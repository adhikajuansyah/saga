from sqlalchemy.orm import Session
from app.models.company import Company
from app.models.division import Division
from app.schemas.organization import CompanyCreate, CompanyUpdate, DivisionCreate

def get_companies(db: Session):
    return db.query(Company).order_by(Company.name).all()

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

def get_divisions(db: Session, company_id: int | None = None):
    q = db.query(Division).order_by(Division.name)
    if company_id:
        q = q.filter(Division.company_id == company_id)
    return q.all()

def create_division(db: Session, payload: DivisionCreate):
    db_div = Division(name=payload.name, company_id=payload.company_id)
    db.add(db_div)
    db.commit()
    db.refresh(db_div)
    return db_div

def get_division(db: Session, division_id: int):
    return db.query(Division).filter(Division.id == division_id).first()
