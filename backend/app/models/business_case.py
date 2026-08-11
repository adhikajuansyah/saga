from datetime import datetime

from sqlalchemy import DateTime, Integer, String, Text, func, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class BusinessCase(Base):
    __tablename__ = "business_cases"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    division_id: Mapped[int] = mapped_column(ForeignKey("divisions.id", ondelete="CASCADE"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(128), nullable=False)
    slug: Mapped[str] = mapped_column(String(128), unique=True, index=True, nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    division = relationship("Division", back_populates="business_cases")

    field_definitions = relationship(
        "FieldDefinition",
        back_populates="business_case",
        cascade="all, delete-orphan",
        order_by="FieldDefinition.display_order",
    )
    records = relationship(
        "Record",
        back_populates="business_case",
        cascade="all, delete-orphan",
    )

    @property
    def division_name(self) -> str | None:
        return self.division.name if self.division else None

    @property
    def company_name(self) -> str | None:
        return self.division.company.name if self.division and self.division.company else None
