from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.crud import business_case as bc_crud
from app.crud import field_definition as crud
from app.core.deps import get_current_user, require_division_admin
from app.models.user import User, UserRole
from app.database import get_db
from app.schemas.field_definition import (
    FieldDefinitionCreate,
    FieldDefinitionOut,
    FieldDefinitionUpdate,
)

router = APIRouter(prefix="/mapping-workspaces/{slug}/fields", tags=["mapping-workspace-fields"])


def _get_business_case_or_404(db: Session, slug: str, current_user: User | None = None):
    business_case = bc_crud.get_business_case_by_slug(db, slug)
    if not business_case:
        raise HTTPException(status_code=404, detail="Mapping workspace not found")
        
    if current_user and current_user.role != UserRole.superuser:
        if current_user.role == UserRole.company_admin:
            if business_case.division.company_id != current_user.company_id:
                raise HTTPException(status_code=403, detail="Access to this mapping workspace is not permitted")
        else:
            if business_case.division_id != current_user.division_id:
                raise HTTPException(status_code=403, detail="Access to this mapping workspace is not permitted")
    return business_case


@router.get("", response_model=list[FieldDefinitionOut])
def list_fields(slug: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    business_case = _get_business_case_or_404(db, slug, current_user)
    return crud.get_field_definitions(db, business_case.id)


@router.post("", response_model=FieldDefinitionOut, status_code=status.HTTP_201_CREATED)
def create_field(
    slug: str,
    payload: FieldDefinitionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_division_admin),
):
    business_case = _get_business_case_or_404(db, slug, current_user)
    return crud.create_field_definition(db, business_case.id, payload)


@router.put("/{field_id}", response_model=FieldDefinitionOut)
def update_field(
    slug: str,
    field_id: int,
    payload: FieldDefinitionUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_division_admin),
):
    business_case = _get_business_case_or_404(db, slug, current_user)
    field = crud.get_field_definition(db, field_id)
    if not field or field.business_case_id != business_case.id:
        raise HTTPException(status_code=404, detail="Field definition not found")
    return crud.update_field_definition(db, field, payload)


@router.delete("/{field_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_field(
    slug: str, field_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_division_admin)
):
    business_case = _get_business_case_or_404(db, slug, current_user)
    field = crud.get_field_definition(db, field_id)
    if not field or field.business_case_id != business_case.id:
        raise HTTPException(status_code=404, detail="Field definition not found")
    crud.delete_field_definition(db, field)
