from datetime import datetime
from pydantic import BaseModel, ConfigDict

class CompanyBase(BaseModel):
    name: str

class CompanyCreate(CompanyBase):
    pass

class CompanyUpdate(CompanyBase):
    pass

class CompanyOut(CompanyBase):
    model_config = ConfigDict(from_attributes=True)
    id: int
    created_at: datetime


class DivisionBase(BaseModel):
    name: str
    company_id: int

class DivisionCreate(DivisionBase):
    pass

class DivisionUpdate(BaseModel):
    name: str

class DivisionOut(DivisionBase):
    model_config = ConfigDict(from_attributes=True)
    id: int
    created_at: datetime


class CompanyPage(BaseModel):
    total: int
    page: int
    page_size: int
    items: list[CompanyOut]


class DivisionPage(BaseModel):
    total: int
    page: int
    page_size: int
    items: list[DivisionOut]
