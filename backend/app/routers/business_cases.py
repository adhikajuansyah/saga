from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.crud import business_case as crud
from app.core.deps import get_current_user, require_admin
from app.database import get_db
from app.models.user import User, UserRole
from app.models.user_business_case import UserBusinessCase
from app.schemas.business_case import (
    BusinessCaseCreate,
    BusinessCaseDetail,
    BusinessCaseOut,
    BusinessCaseUpdate,
)

router = APIRouter(prefix="/business-cases", tags=["business-cases"])


def _check_bc_permission(db: Session, user: User, business_case_id: int):
    """Raise 403 if a non-admin user lacks permission for this business case."""
    if user.role == UserRole.admin:
        return
    perm = (
        db.query(UserBusinessCase)
        .filter(
            UserBusinessCase.user_id == user.id,
            UserBusinessCase.business_case_id == business_case_id,
        )
        .first()
    )
    if not perm:
        raise HTTPException(status_code=403, detail="Access to this business case is not permitted")


@router.get("", response_model=list[BusinessCaseOut])
def list_business_cases(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    all_cases = crud.get_business_cases(db)
    if current_user.role == UserRole.admin:
        return all_cases
    permitted_ids = {
        p.business_case_id
        for p in db.query(UserBusinessCase).filter(UserBusinessCase.user_id == current_user.id).all()
    }
    return [bc for bc in all_cases if bc.id in permitted_ids]


@router.post("", response_model=BusinessCaseOut, status_code=status.HTTP_201_CREATED)
def create_business_case(
    payload: BusinessCaseCreate, db: Session = Depends(get_db), _=Depends(require_admin)
):
    try:
        return crud.create_business_case(db, payload)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="A business case with this slug already exists")


@router.get("/{slug}", response_model=BusinessCaseDetail)
def get_business_case(slug: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    business_case = crud.get_business_case_by_slug(db, slug)
    if not business_case:
        raise HTTPException(status_code=404, detail="Business case not found")
    _check_bc_permission(db, current_user, business_case.id)
    return business_case


@router.put("/{slug}", response_model=BusinessCaseOut)
def update_business_case(
    slug: str,
    payload: BusinessCaseUpdate,
    db: Session = Depends(get_db),
    _=Depends(require_admin),
):
    business_case = crud.get_business_case_by_slug(db, slug)
    if not business_case:
        raise HTTPException(status_code=404, detail="Business case not found")
    return crud.update_business_case(db, business_case, payload)


@router.delete("/{slug}", status_code=status.HTTP_204_NO_CONTENT)
def delete_business_case(slug: str, db: Session = Depends(get_db), _=Depends(require_admin)):
    business_case = crud.get_business_case_by_slug(db, slug)
    if not business_case:
        raise HTTPException(status_code=404, detail="Business case not found")
    crud.delete_business_case(db, business_case)
