from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.crud import business_case as bc_crud
from app.crud import field_definition as field_crud
from app.crud import record as crud
from app.core.deps import get_current_user, require_editor
from app.database import get_db
from app.models.user import User, UserRole
from app.models.user_business_case import UserBusinessCase
from app.schemas.record import RecordCreate, RecordOut, RecordPage, RecordUpdate
from app.schemas.validators import validate_record_data

router = APIRouter(prefix="/business-cases/{slug}/records", tags=["records"])


def _validation_error_detail(exc: ValidationError) -> list[dict]:
    return [
        {"loc": error["loc"], "msg": error["msg"], "type": error["type"]}
        for error in exc.errors()
    ]


def _get_business_case_and_fields(db: Session, slug: str, current_user: User | None = None):
    business_case = bc_crud.get_business_case_by_slug(db, slug)
    if not business_case:
        raise HTTPException(status_code=404, detail="Business case not found")
    if current_user and current_user.role != UserRole.admin:
        perm = (
            db.query(UserBusinessCase)
            .filter(
                UserBusinessCase.user_id == current_user.id,
                UserBusinessCase.business_case_id == business_case.id,
            )
            .first()
        )
        if not perm:
            raise HTTPException(status_code=403, detail="Access to this business case is not permitted")
    fields = field_crud.get_field_definitions(db, business_case.id)
    return business_case, fields


def _check_unique_fields(db: Session, business_case_id: int, fields, data: dict, record_id=None):
    for field in fields:
        rule = field.validation_rule or {}
        if rule.get("unique") and field.field_name in data and data[field.field_name] is not None:
            existing = crud.find_active_by_field_value(
                db, business_case_id, field.field_name, data[field.field_name], exclude_record_id=record_id
            )
            if existing:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"{field.field_label} '{data[field.field_name]}' already exists",
                )


@router.get("", response_model=RecordPage)
def list_records(
    slug: str,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=200),
    search: str | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    business_case, _fields = _get_business_case_and_fields(db, slug, current_user)
    total, items = crud.list_records(db, business_case.id, page, page_size, search)
    return RecordPage(total=total, page=page, page_size=page_size, items=items)


@router.post("", response_model=RecordOut, status_code=status.HTTP_201_CREATED)
def create_record(
    slug: str,
    payload: RecordCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_editor),
):
    business_case, fields = _get_business_case_and_fields(db, slug, current_user)
    try:
        validated = validate_record_data(fields, payload.data, partial=False)
    except ValidationError as exc:
        raise HTTPException(status_code=422, detail=_validation_error_detail(exc))

    _check_unique_fields(db, business_case.id, fields, validated)
    return crud.create_record(db, business_case.id, validated, current_user.username)


@router.get("/{record_id}", response_model=RecordOut)
def get_record(
    slug: str, record_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)
):
    business_case, _fields = _get_business_case_and_fields(db, slug, current_user)
    record = crud.get_record(db, record_id, business_case.id)
    if not record:
        raise HTTPException(status_code=404, detail="Record not found")
    return record


@router.put("/{record_id}", response_model=RecordOut)
def update_record(
    slug: str,
    record_id: int,
    payload: RecordUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_editor),
):
    business_case, fields = _get_business_case_and_fields(db, slug, current_user)
    record = crud.get_record(db, record_id, business_case.id)
    if not record:
        raise HTTPException(status_code=404, detail="Record not found")

    try:
        validated = validate_record_data(fields, payload.data, partial=True)
    except ValidationError as exc:
        raise HTTPException(status_code=422, detail=_validation_error_detail(exc))

    _check_unique_fields(db, business_case.id, fields, validated, record_id=record_id)
    return crud.update_record(db, record, validated, current_user.username)


@router.delete("/{record_id}", response_model=RecordOut)
def delete_record(
    slug: str,
    record_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_editor),
):
    business_case, _fields = _get_business_case_and_fields(db, slug, current_user)
    record = crud.get_record(db, record_id, business_case.id)
    if not record:
        raise HTTPException(status_code=404, detail="Record not found")
    return crud.soft_delete_record(db, record, current_user.username)
