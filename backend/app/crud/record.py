from sqlalchemy import String, cast, func
from sqlalchemy.orm import Session

from app.models.record import Record


def list_records(
    db: Session,
    business_case_id: int,
    page: int = 1,
    page_size: int = 20,
    search: str | None = None,
    include_inactive: bool = False,
):
    query = db.query(Record).filter(Record.business_case_id == business_case_id)
    if not include_inactive:
        query = query.filter(Record.is_active.is_(True))
    if search:
        query = query.filter(
            func.lower(cast(func.json_extract(Record.data, "$"), String)).contains(search.lower())
        )

    total = query.count()
    items = (
        query.order_by(Record.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    return total, items


def get_record(db: Session, record_id: int, business_case_id: int) -> Record | None:
    return (
        db.query(Record)
        .filter(Record.id == record_id, Record.business_case_id == business_case_id)
        .first()
    )


def find_active_by_field_value(
    db: Session,
    business_case_id: int,
    field_name: str,
    value,
    exclude_record_id: int | None = None,
) -> Record | None:
    query = db.query(Record).filter(
        Record.business_case_id == business_case_id,
        Record.is_active.is_(True),
        func.json_extract(Record.data, f"$.{field_name}") == value,
    )
    if exclude_record_id is not None:
        query = query.filter(Record.id != exclude_record_id)
    return query.first()


def create_record(db: Session, business_case_id: int, data: dict, username: str) -> Record:
    record = Record(
        business_case_id=business_case_id,
        data=data,
        created_by=username,
        updated_by=username,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


def update_record(db: Session, record: Record, data: dict, username: str) -> Record:
    record.data = {**record.data, **data}
    record.updated_by = username
    db.commit()
    db.refresh(record)
    return record


def soft_delete_record(db: Session, record: Record, username: str) -> Record:
    record.is_active = False
    record.updated_by = username
    db.commit()
    db.refresh(record)
    return record
