from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.schemas.field_definition import FieldDefinitionOut


class BusinessCaseBase(BaseModel):
    name: str
    slug: str
    division_id: int
    description: str | None = None


class BusinessCaseCreate(BusinessCaseBase):
    pass


class BusinessCaseUpdate(BaseModel):
    name: str | None = None
    description: str | None = None


class BusinessCaseOut(BusinessCaseBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    company_name: str | None = None
    division_name: str | None = None


class BusinessCaseDetail(BusinessCaseOut):
    field_definitions: list[FieldDefinitionOut] = []
