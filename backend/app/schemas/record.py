from datetime import datetime

from pydantic import BaseModel, ConfigDict


class RecordCreate(BaseModel):
    data: dict


class RecordUpdate(BaseModel):
    data: dict


class RecordOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    business_case_id: int
    data: dict
    is_active: bool
    created_by: str | None
    created_at: datetime
    updated_by: str | None
    updated_at: datetime


class RecordPage(BaseModel):
    total: int
    page: int
    page_size: int
    items: list[RecordOut]

class RecordHistoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    record_id: int
    action: str
    old_data: dict | None
    new_data: dict | None
    changed_by: str | None
    changed_at: datetime
