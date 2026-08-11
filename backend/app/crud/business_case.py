from sqlalchemy.orm import Session, joinedload

from app.models.business_case import BusinessCase
from app.models.division import Division
from app.schemas.business_case import BusinessCaseCreate, BusinessCaseUpdate


def get_business_cases(db: Session) -> list[BusinessCase]:
    return (
        db.query(BusinessCase)
        .options(joinedload(BusinessCase.division).joinedload(Division.company))
        .order_by(BusinessCase.id)
        .all()
    )


def get_business_case(db: Session, business_case_id: int) -> BusinessCase | None:
    return db.query(BusinessCase).filter(BusinessCase.id == business_case_id).first()


def get_business_case_by_slug(db: Session, slug: str) -> BusinessCase | None:
    return (
        db.query(BusinessCase)
        .options(joinedload(BusinessCase.field_definitions))
        .filter(BusinessCase.slug == slug)
        .first()
    )


def create_business_case(db: Session, payload: BusinessCaseCreate) -> BusinessCase:
    business_case = BusinessCase(**payload.model_dump())
    db.add(business_case)
    db.commit()
    db.refresh(business_case)
    return business_case


def update_business_case(
    db: Session, business_case: BusinessCase, payload: BusinessCaseUpdate
) -> BusinessCase:
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(business_case, key, value)
    db.commit()
    db.refresh(business_case)
    return business_case


def delete_business_case(db: Session, business_case: BusinessCase) -> None:
    db.delete(business_case)
    db.commit()
