from pydantic import BaseModel, ConfigDict

from app.models.field_definition import FieldType


class FieldDefinitionBase(BaseModel):
    field_name: str
    field_label: str
    field_type: FieldType
    is_required: bool = False
    validation_rule: dict | None = None
    options: list | None = None
    display_order: int = 0


class FieldDefinitionCreate(FieldDefinitionBase):
    pass


class FieldDefinitionUpdate(BaseModel):
    field_name: str | None = None
    field_label: str | None = None
    field_type: FieldType | None = None
    is_required: bool | None = None
    validation_rule: dict | None = None
    options: list | None = None
    display_order: int | None = None


class FieldDefinitionOut(FieldDefinitionBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    business_case_id: int
