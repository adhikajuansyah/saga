from typing import Any
from sqlalchemy.orm import Session
from app.models.system_log import SystemLog

def log_action(
    db: Session,
    entity_type: str,
    entity_id: int,
    action: str,
    changed_by: str,
    old_data: dict[str, Any] | None = None,
    new_data: dict[str, Any] | None = None,
):
    log = SystemLog(
        entity_type=entity_type,
        entity_id=entity_id,
        action=action,
        old_data=old_data,
        new_data=new_data,
        changed_by=changed_by,
    )
    db.add(log)
    # The caller is responsible for db.commit()
