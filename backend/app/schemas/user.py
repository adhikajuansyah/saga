from pydantic import BaseModel, ConfigDict

from app.models.user import UserRole


class UserBase(BaseModel):
    username: str
    role: UserRole = UserRole.member
    company_id: int | None = None
    division_id: int | None = None


class UserCreate(UserBase):
    password: str


class UserUpdate(BaseModel):
    username: str | None = None
    role: UserRole | None = None
    password: str | None = None
    company_id: int | None = None
    division_id: int | None = None


from app.schemas.organization import CompanyOut, DivisionOut

class UserOut(UserBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    company: CompanyOut | None = None
    division: DivisionOut | None = None


class UserPage(BaseModel):
    total: int
    page: int
    page_size: int
    items: list[UserOut]
