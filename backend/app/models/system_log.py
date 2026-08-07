from sqlalchemy import Column, Integer, String, JSON, DateTime, func
from app.database import Base

class SystemLog(Base):
    __tablename__ = "system_logs"

    id = Column(Integer, primary_key=True, index=True)
    entity_type = Column(String(50), nullable=False, index=True)  # e.g., 'company', 'division', 'user'
    entity_id = Column(Integer, nullable=False, index=True)
    action = Column(String(20), nullable=False) # e.g., 'create', 'update', 'delete'
    old_data = Column(JSON, nullable=True)
    new_data = Column(JSON, nullable=True)
    changed_by = Column(String(64), nullable=True)
    changed_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
