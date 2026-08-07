from datetime import datetime
from pydantic import BaseModel, ConfigDict
from typing import Any

class SystemLogBase(BaseModel):
    entity_type: str
    entity_id: int
    action: str
    old_data: dict[str, Any] | None = None
    new_data: dict[str, Any] | None = None
    changed_by: str | None = None

class SystemLogCreate(SystemLogBase):
    pass

class SystemLogOut(SystemLogBase):
    model_config = ConfigDict(from_attributes=True)
    id: int
    changed_at: datetime
