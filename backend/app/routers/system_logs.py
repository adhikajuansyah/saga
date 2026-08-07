from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.system_log import SystemLog
from app.models.user import User, UserRole
from app.schemas.system_log import SystemLogOut
from app.core.deps import get_current_user

router = APIRouter(prefix="/system-logs", tags=["system-logs"])

@router.get("/{entity_type}/{entity_id}", response_model=list[SystemLogOut])
def get_logs_for_entity(
    entity_type: str,
    entity_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role == UserRole.member:
        raise HTTPException(status_code=403, detail="Members cannot view system logs")

    if current_user.role != UserRole.superuser:
        # Prevent cross-tenant log viewing
        if entity_type == "user":
            user_target = db.query(User).filter(User.id == entity_id).first()
            if not user_target:
                raise HTTPException(status_code=404, detail="Target user not found")
            if current_user.role == UserRole.company_admin and user_target.company_id != current_user.company_id:
                raise HTTPException(status_code=403, detail="Cannot view logs of user in another company")
            if current_user.role == UserRole.division_admin and user_target.division_id != current_user.division_id:
                raise HTTPException(status_code=403, detail="Cannot view logs of user in another division")
        
        elif entity_type == "company":
            if entity_id != current_user.company_id:
                raise HTTPException(status_code=403, detail="Cannot view logs of another company")
                
        elif entity_type == "division":
            if current_user.role == UserRole.division_admin and entity_id != current_user.division_id:
                raise HTTPException(status_code=403, detail="Cannot view logs of another division")
            elif current_user.role == UserRole.company_admin:
                from app.models.division import Division
                div = db.query(Division).filter(Division.id == entity_id).first()
                if not div or div.company_id != current_user.company_id:
                    raise HTTPException(status_code=403, detail="Cannot view logs of division in another company")

    return db.query(SystemLog).filter(
        SystemLog.entity_type == entity_type,
        SystemLog.entity_id == entity_id
    ).order_by(SystemLog.changed_at.desc()).limit(10).all()
