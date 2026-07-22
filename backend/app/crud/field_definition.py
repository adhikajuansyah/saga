from sqlalchemy.orm import Session

from app.models.field_definition import FieldDefinition
from app.schemas.field_definition import FieldDefinitionCreate, FieldDefinitionUpdate


def get_field_definitions(db: Session, business_case_id: int) -> list[FieldDefinition]:
    return (
        db.query(FieldDefinition)
        .filter(FieldDefinition.business_case_id == business_case_id)
        .order_by(FieldDefinition.display_order)
        .all()
    )


def get_field_definition(db: Session, field_id: int) -> FieldDefinition | None:
    return db.query(FieldDefinition).filter(FieldDefinition.id == field_id).first()


def create_field_definition(
    db: Session, business_case_id: int, payload: FieldDefinitionCreate
) -> FieldDefinition:
    field = FieldDefinition(business_case_id=business_case_id, **payload.model_dump())
    db.add(field)
    db.commit()
    db.refresh(field)
    return field


def update_field_definition(
    db: Session, field: FieldDefinition, payload: FieldDefinitionUpdate
) -> FieldDefinition:
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(field, key, value)
    db.commit()
    db.refresh(field)
    return field


def delete_field_definition(db: Session, field: FieldDefinition) -> None:
    db.delete(field)
    db.commit()
