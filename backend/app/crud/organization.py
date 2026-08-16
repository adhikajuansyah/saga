from sqlalchemy.orm import Session
from app.models.company import Company
from app.models.division import Division
from app.schemas.organization import CompanyCreate, CompanyUpdate, DivisionCreate

def get_companies(
    db: Session,
    page: int = 1,
    page_size: int = 20,
    search: str | None = None
) -> tuple[int, list[Company]]:
    q = db.query(Company)
    if search:
        q = q.filter(Company.name.ilike(f"%{search}%"))
    
    total = q.count()
    items = q.order_by(Company.name).offset((page - 1) * page_size).limit(page_size).all()
    return total, items

def get_company(db: Session, company_id: int):
    return db.query(Company).filter(Company.id == company_id).first()

def create_company(db: Session, payload: CompanyCreate):
    db_company = Company(name=payload.name)
    db.add(db_company)
    db.commit()
    db.refresh(db_company)
    return db_company

def update_company(db: Session, company: Company, payload: CompanyUpdate):
    company.name = payload.name
    db.commit()
    db.refresh(company)
    return company

def delete_company(db: Session, company: Company):
    db.delete(company)
    db.commit()

def get_divisions(
    db: Session,
    company_id: int | None = None,
    page: int = 1,
    page_size: int = 20,
    search: str | None = None
) -> tuple[int, list[Division]]:
    q = db.query(Division)
    if company_id:
        q = q.filter(Division.company_id == company_id)
    if search:
        q = q.filter(Division.name.ilike(f"%{search}%"))
        
    total = q.count()
    items = q.order_by(Division.name).offset((page - 1) * page_size).limit(page_size).all()
    return total, items

def create_division(db: Session, payload: DivisionCreate):
    db_div = Division(name=payload.name, company_id=payload.company_id)
    db.add(db_div)
    db.commit()
    db.refresh(db_div)
    return db_div

def get_division(db: Session, division_id: int):
    return db.query(Division).filter(Division.id == division_id).first()
