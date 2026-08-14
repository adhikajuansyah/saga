from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.crud import organization as crud
from app.core.deps import get_current_user, require_superuser, require_company_admin, require_division_admin
from app.database import get_db
from app.models.user import User, UserRole
from app.schemas.organization import CompanyCreate, CompanyOut, CompanyUpdate, DivisionCreate, DivisionOut, DivisionUpdate, CompanyPage, DivisionPage
from app.crud.system_log import log_action

router = APIRouter(prefix="/organizations", tags=["organizations"])

@router.get("/companies", response_model=CompanyPage)
def list_companies(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=200),
    search: str | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_division_admin)
):
    if current_user.role == UserRole.superuser:
        total, items = crud.get_companies(db, page, page_size, search)
    else:
        # Filter for company admin and division admin (only their own company)
        total, all_comps = crud.get_companies(db, 1, 1000, search) # Fetch all for now to filter, or properly filter in crud.
        items = [c for c in all_comps if c.id == current_user.company_id]
        total = len(items)
        # Apply manual pagination
        items = items[(page-1)*page_size : page*page_size]

    return CompanyPage(total=total, page=page, page_size=page_size, items=items)

@router.post("/companies", response_model=CompanyOut, status_code=status.HTTP_201_CREATED)
def create_company(payload: CompanyCreate, db: Session = Depends(get_db), current_user: User = Depends(require_superuser)):
    try:
        company = crud.create_company(db, payload)
        log_action(db, "company", company.id, "create", current_user.username, new_data={"name": company.name})
        db.commit()
        return company
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="Company with this name already exists")


@router.patch("/companies/{company_id}", response_model=CompanyOut)
def update_company(company_id: int, payload: CompanyUpdate, db: Session = Depends(get_db), current_user: User = Depends(require_superuser)):
    company = crud.get_company(db, company_id)
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    old_data = {"name": company.name}
    try:
        updated = crud.update_company(db, company, payload)
        log_action(db, "company", updated.id, "update", current_user.username, old_data=old_data, new_data={"name": updated.name})
        db.commit()
        return updated
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="Company with this name already exists")


@router.delete("/companies/{company_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_company(company_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_superuser)):
    company = crud.get_company(db, company_id)
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    old_data = {"name": company.name}
    crud.delete_company(db, company)
    log_action(db, "company", company_id, "delete", current_user.username, old_data=old_data)
    db.commit()


@router.get("/divisions", response_model=DivisionPage)
def list_divisions(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=200),
    search: str | None = None,
    db: Session = Depends(get_db), 
    current_user: User = Depends(require_division_admin)
):
    company_id = None if current_user.role == UserRole.superuser else current_user.company_id
    total, items = crud.get_divisions(db, company_id=company_id, page=page, page_size=page_size, search=search)
    return DivisionPage(total=total, page=page, page_size=page_size, items=items)

@router.post("/divisions", response_model=DivisionOut, status_code=status.HTTP_201_CREATED)
def create_division(payload: DivisionCreate, db: Session = Depends(get_db), current_user: User = Depends(require_company_admin)):
    if current_user.role != UserRole.superuser and payload.company_id != current_user.company_id:
        raise HTTPException(status_code=403, detail="You can only create divisions for your own company")
    division = crud.create_division(db, payload)
    log_action(db, "division", division.id, "create", current_user.username, new_data={"name": division.name, "company_id": division.company_id})
    db.commit()
    return division

@router.patch("/divisions/{division_id}", response_model=DivisionOut)
def update_division(division_id: int, payload: DivisionUpdate, db: Session = Depends(get_db), current_user: User = Depends(require_company_admin)):
    div = crud.get_division(db, division_id)
    if not div:
        raise HTTPException(status_code=404, detail="Division not found")
    if current_user.role != UserRole.superuser and div.company_id != current_user.company_id:
        raise HTTPException(status_code=403, detail="Not allowed to edit this division")
    
    old_data = {"name": div.name}
    div.name = payload.name
    log_action(db, "division", div.id, "update", current_user.username, old_data=old_data, new_data={"name": div.name})
    db.commit()
    db.refresh(div)
    return div

@router.delete("/divisions/{division_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_division(division_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_company_admin)):
    div = crud.get_division(db, division_id)
    if not div:
        raise HTTPException(status_code=404, detail="Division not found")
    if current_user.role != UserRole.superuser and div.company_id != current_user.company_id:
        raise HTTPException(status_code=403, detail="Not allowed to delete this division")
    
    old_data = {"name": div.name, "company_id": div.company_id}
    db.delete(div)
    log_action(db, "division", division_id, "delete", current_user.username, old_data=old_data)
    db.commit()
