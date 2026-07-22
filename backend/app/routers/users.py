from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.deps import require_admin
from app.core.security import hash_password
from app.crud.user import create_user, get_user_by_username
from app.database import get_db
from app.models.business_case import BusinessCase
from app.models.user import User, UserRole
from app.models.user_business_case import UserBusinessCase
from app.schemas.user import PermissionOut, UserCreate, UserOut, UserUpdate

router = APIRouter(prefix="/users", tags=["users"])


@router.get("", response_model=list[UserOut])
def list_users(db: Session = Depends(get_db), _=Depends(require_admin)):
    return db.query(User).order_by(User.id).all()


@router.post("", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_new_user(body: UserCreate, db: Session = Depends(get_db), _=Depends(require_admin)):
    if get_user_by_username(db, body.username):
        raise HTTPException(status_code=409, detail=f"Username '{body.username}' already exists")
    return create_user(db, username=body.username, password=body.password, role=body.role)


@router.put("/{user_id}", response_model=UserOut)
def update_user(
    user_id: int,
    body: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if body.role is not None:
        if user.id == current_user.id and body.role != UserRole.admin:
            raise HTTPException(status_code=400, detail="Cannot remove your own admin role")
        user.role = body.role

    if body.password is not None:
        user.hashed_password = hash_password(body.password)

    db.commit()
    db.refresh(user)
    return user


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot delete your own account")
    db.delete(user)
    db.commit()


# --- Permission management ---

@router.get("/{user_id}/permissions", response_model=list[PermissionOut])
def list_user_permissions(user_id: int, db: Session = Depends(get_db), _=Depends(require_admin)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return db.query(UserBusinessCase).filter(UserBusinessCase.user_id == user_id).all()


@router.post("/{user_id}/permissions/{business_case_id}", response_model=PermissionOut, status_code=status.HTTP_201_CREATED)
def grant_permission(
    user_id: int,
    business_case_id: int,
    db: Session = Depends(get_db),
    _=Depends(require_admin),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    bc = db.query(BusinessCase).filter(BusinessCase.id == business_case_id).first()
    if not bc:
        raise HTTPException(status_code=404, detail="Business case not found")

    existing = (
        db.query(UserBusinessCase)
        .filter(UserBusinessCase.user_id == user_id, UserBusinessCase.business_case_id == business_case_id)
        .first()
    )
    if existing:
        return existing

    perm = UserBusinessCase(user_id=user_id, business_case_id=business_case_id)
    db.add(perm)
    db.commit()
    db.refresh(perm)
    return perm


@router.delete("/{user_id}/permissions/{business_case_id}", status_code=status.HTTP_204_NO_CONTENT)
def revoke_permission(
    user_id: int,
    business_case_id: int,
    db: Session = Depends(get_db),
    _=Depends(require_admin),
):
    perm = (
        db.query(UserBusinessCase)
        .filter(UserBusinessCase.user_id == user_id, UserBusinessCase.business_case_id == business_case_id)
        .first()
    )
    if not perm:
        raise HTTPException(status_code=404, detail="Permission not found")
    db.delete(perm)
    db.commit()
