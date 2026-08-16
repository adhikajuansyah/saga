from fastapi import HTTPException, status

from app.models.business_case import BusinessCase
from app.models.user import User, UserRole


def ensure_business_case_access(user: User, business_case: BusinessCase) -> None:
    """Ensure a user can access a Mapping Workspace within their tenant scope."""
    if user.role == UserRole.superuser:
        return

    division = business_case.division
    if division is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access to this mapping workspace is not permitted",
        )

    if user.role == UserRole.company_admin:
        allowed = user.company_id is not None and division.company_id == user.company_id
    else:
        allowed = user.division_id is not None and business_case.division_id == user.division_id

    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access to this mapping workspace is not permitted",
        )
