from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.crud import business_case as crud
from app.core.deps import get_current_user, require_division_admin
from app.database import get_db
from app.models.user import User, UserRole
from app.schemas.business_case import (
    BusinessCaseCreate,
    BusinessCaseDetail,
    BusinessCaseOut,
    BusinessCaseUpdate,
)
from app.models.division import Division

router = APIRouter(prefix="/mapping-workspaces", tags=["mapping-workspaces"])


def _check_bc_permission(db: Session, user: User, business_case_id: int):
    """Raise 403 if a user lacks permission for this mapping workspace."""
    if user.role == UserRole.superuser:
        return
    bc = crud.get_business_case(db, business_case_id)
    if not bc:
        raise HTTPException(status_code=404, detail="Mapping workspace not found")
        
    if user.role == UserRole.company_admin:
        if bc.division.company_id != user.company_id:
            raise HTTPException(status_code=403, detail="Access to this mapping workspace is not permitted")
        return
        
    if bc.division_id != user.division_id:
        raise HTTPException(status_code=403, detail="Access to this mapping workspace is not permitted")


@router.get("", response_model=list[BusinessCaseOut])
def list_business_cases(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    all_cases = crud.get_business_cases(db)
    if current_user.role == UserRole.superuser:
        return all_cases
    if current_user.role == UserRole.company_admin:
        return [bc for bc in all_cases if bc.division.company_id == current_user.company_id]
    return [bc for bc in all_cases if bc.division_id == current_user.division_id]


@router.post("", response_model=BusinessCaseOut, status_code=status.HTTP_201_CREATED)
def create_business_case(
    payload: BusinessCaseCreate, db: Session = Depends(get_db), current_user: User = Depends(require_division_admin)
):
    if current_user.role == UserRole.company_admin:
        div = db.query(Division).filter(Division.id == payload.division_id).first()
        if not div or div.company_id != current_user.company_id:
            raise HTTPException(status_code=403, detail="Not permitted to create a mapping workspace for this division")
    elif current_user.role == UserRole.division_admin:
        if payload.division_id != current_user.division_id:
            raise HTTPException(status_code=403, detail="Not permitted to create a mapping workspace for this division")
    try:
        return crud.create_business_case(db, payload)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="A mapping workspace with this slug already exists")


@router.get("/{slug}", response_model=BusinessCaseDetail)
def get_business_case(slug: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    business_case = crud.get_business_case_by_slug(db, slug)
    if not business_case:
        raise HTTPException(status_code=404, detail="Mapping workspace not found")
    _check_bc_permission(db, current_user, business_case.id)
    return business_case


@router.put("/{slug}", response_model=BusinessCaseOut)
def update_business_case(
    slug: str,
    payload: BusinessCaseUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_division_admin),
):
    business_case = crud.get_business_case_by_slug(db, slug)
    if not business_case:
        raise HTTPException(status_code=404, detail="Mapping workspace not found")
    _check_bc_permission(db, current_user, business_case.id)
    return crud.update_business_case(db, business_case, payload)


@router.delete("/{slug}", status_code=status.HTTP_204_NO_CONTENT)
def delete_business_case(slug: str, db: Session = Depends(get_db), current_user: User = Depends(require_division_admin)):
    business_case = crud.get_business_case_by_slug(db, slug)
    if not business_case:
        raise HTTPException(status_code=404, detail="Mapping workspace not found")
    _check_bc_permission(db, current_user, business_case.id)
    crud.delete_business_case(db, business_case)
