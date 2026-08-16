from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_company_admin
from app.core.security import hash_password
from app.crud import user as crud
from app.crud.user import create_user, get_user_by_username
from app.database import get_db
from app.models.business_case import BusinessCase
from app.models.division import Division
from app.models.user import User, UserRole
from app.schemas.user import UserCreate, UserOut, UserUpdate
from app.crud.system_log import log_action

router = APIRouter(prefix="/users", tags=["users"])


from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.schemas.user import UserCreate, UserOut, UserUpdate, UserPage


def _ensure_division_matches_company(
    db: Session,
    division_id: int | None,
    company_id: int | None,
    current_user: User,
) -> None:
    if division_id is None:
        return

    division = db.query(Division).filter(Division.id == division_id).first()
    if not division:
        raise HTTPException(status_code=404, detail="Target division not found")

    if company_id is None or division.company_id != company_id:
        if current_user.role == UserRole.superuser:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Division must belong to the user's company",
            )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cannot create a user in a division from another company",
        )

@router.get("", response_model=UserPage)
def list_users(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=200),
    search: str | None = None,
    role: str | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role == UserRole.member:
        raise HTTPException(status_code=403, detail="Not enough permissions")

    company_id = current_user.company_id if current_user.role == UserRole.company_admin else None
    division_id = current_user.division_id if current_user.role == UserRole.division_admin else None

    total, items = crud.get_users(
        db, page=page, page_size=page_size, search=search, company_id=company_id, division_id=division_id, role=role
    )
    return UserPage(total=total, page=page, page_size=page_size, items=items)


@router.post("", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_new_user(payload: UserCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if get_user_by_username(db, payload.username):
        raise HTTPException(status_code=409, detail=f"Username '{payload.username}' already exists")
    
    company_id = payload.company_id
    division_id = payload.division_id

    if current_user.role == UserRole.superuser:
        # Superuser can do anything, just use provided payload
        pass
    elif current_user.role == UserRole.company_admin:
        if payload.role in [UserRole.superuser, UserRole.company_admin]:
            raise HTTPException(status_code=403, detail="Cannot create this role")
        company_id = current_user.company_id # Force to their own company
    elif current_user.role == UserRole.division_admin:
        if payload.role != UserRole.member:
            raise HTTPException(status_code=403, detail="Cannot create this role")
        company_id = current_user.company_id # Force
        division_id = current_user.division_id # Force
    else:
        raise HTTPException(status_code=403, detail="Not enough permissions")

    _ensure_division_matches_company(db, division_id, company_id, current_user)

    user = create_user(db, username=payload.username, password=payload.password, role=payload.role, company_id=company_id, division_id=division_id)
    log_action(db, "user", user.id, "create", current_user.username, new_data={"username": user.username, "role": user.role})
    db.commit()
    return user


@router.put("/{user_id}", response_model=UserOut)
def update_user(
    user_id: int,
    payload: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if current_user.role == UserRole.member:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    elif current_user.role == UserRole.company_admin:
        if user.company_id != current_user.company_id or user.role in [UserRole.superuser, UserRole.company_admin]:
            raise HTTPException(status_code=403, detail="Not enough permissions to edit this user")
    elif current_user.role == UserRole.division_admin:
        if user.division_id != current_user.division_id or user.role != UserRole.member:
            raise HTTPException(status_code=403, detail="Not enough permissions to edit this user")

    old_data = {"username": user.username, "role": user.role}

    if payload.username is not None and payload.username != user.username:
        existing = get_user_by_username(db, payload.username)
        if existing and existing.id != user.id:
            raise HTTPException(status_code=409, detail=f"Username '{payload.username}' already exists")
        user.username = payload.username

    if payload.role is not None:
        if current_user.role == UserRole.company_admin and payload.role in [UserRole.superuser, UserRole.company_admin]:
            raise HTTPException(status_code=403, detail="Cannot assign this role")
        if current_user.role == UserRole.division_admin and payload.role != UserRole.member:
            raise HTTPException(status_code=403, detail="Cannot assign this role")
        user.role = payload.role

    if payload.password is not None:
        user.hashed_password = hash_password(payload.password)

    if payload.company_id is not None and payload.company_id != user.company_id:
        if current_user.role != UserRole.superuser:
            raise HTTPException(status_code=403, detail="Only superuser can change user company")
        from app.models.company import Company
        if not db.query(Company).filter(Company.id == payload.company_id).first():
            raise HTTPException(status_code=404, detail="Target company not found")
        old_data["company_id"] = user.company_id
        user.company_id = payload.company_id

    if payload.division_id is not None and payload.division_id != user.division_id:
        from app.models.division import Division
        new_div = db.query(Division).filter(Division.id == payload.division_id).first()
        if not new_div:
            raise HTTPException(status_code=404, detail="Target division not found")
        
        target_company = payload.company_id if payload.company_id is not None else user.company_id
        
        if current_user.role in [UserRole.company_admin, UserRole.division_admin]:
            if new_div.company_id != current_user.company_id:
                raise HTTPException(status_code=403, detail="Cannot move user to a division in another company")
        elif current_user.role == UserRole.superuser:
            if new_div.company_id != target_company:
                raise HTTPException(status_code=400, detail="Division must belong to the user's company")
                
        old_data["division_id"] = user.division_id
        user.division_id = payload.division_id
        
    new_data = {"username": user.username, "role": user.role}
    if "company_id" in old_data:
        new_data["company_id"] = user.company_id
    if "division_id" in old_data:
        new_data["division_id"] = user.division_id
        
    log_action(db, "user", user.id, "update", current_user.username, old_data=old_data, new_data=new_data)

    db.commit()
    db.refresh(user)
    return user


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if current_user.role == UserRole.member:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    elif current_user.role == UserRole.company_admin:
        if user.company_id != current_user.company_id or user.role in [UserRole.superuser, UserRole.company_admin]:
            raise HTTPException(status_code=403, detail="Not enough permissions to delete this user")
    elif current_user.role == UserRole.division_admin:
        if user.division_id != current_user.division_id or user.role != UserRole.member:
            raise HTTPException(status_code=403, detail="Not enough permissions to delete this user")

    old_data = {"username": user.username, "role": user.role}
    db.delete(user)
    log_action(db, "user", user_id, "delete", current_user.username, old_data=old_data)
    db.commit()

