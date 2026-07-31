import copy
from sqlalchemy import String, cast, func
from sqlalchemy.orm import Session

from app.models.record import Record
from app.models.history import RecordHistory


def list_records(
    db: Session,
    business_case_id: int,
    page: int = 1,
    page_size: int = 20,
    search: str | None = None,
    include_inactive: bool = False,
    sort_by: str | None = None,
    sort_dir: str = "desc",
):
    query = db.query(Record).filter(Record.business_case_id == business_case_id)
    if not include_inactive:
        query = query.filter(Record.is_active.is_(True))
    if search:
        query = query.filter(
            func.lower(cast(func.json_extract(Record.data, "$"), String)).contains(search.lower())
        )

    total = query.count()
    
    if sort_by:
        if sort_by in ["id", "created_at", "updated_at", "created_by", "updated_by"]:
            order_col = getattr(Record, sort_by)
        else:
            order_col = func.json_extract(Record.data, f"$.{sort_by}")
            
        if sort_dir.lower() == "asc":
            query = query.order_by(order_col.asc())
        else:
            query = query.order_by(order_col.desc())
    else:
        query = query.order_by(Record.id.desc())

    items = (
        query.offset((page - 1) * page_size)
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
    db.flush()
    history = RecordHistory(
        record_id=record.id,
        business_case_id=business_case_id,
        action="CREATE",
        old_data=None,
        new_data=data,
        changed_by=username
    )
    db.add(history)
    db.commit()
    db.refresh(record)
    return record


def update_record(db: Session, record: Record, data: dict, username: str) -> Record:
    old_data = copy.deepcopy(record.data)
    record.data = {**record.data, **data}
    record.updated_by = username
    
    history = RecordHistory(
        record_id=record.id,
        business_case_id=record.business_case_id,
        action="UPDATE",
        old_data=old_data,
        new_data=record.data,
        changed_by=username
    )
    db.add(history)
    db.commit()
    db.refresh(record)
    return record


def soft_delete_record(db: Session, record: Record, username: str) -> Record:
    old_data = copy.deepcopy(record.data)
    record.is_active = False
    record.updated_by = username
    
    history = RecordHistory(
        record_id=record.id,
        business_case_id=record.business_case_id,
        action="DELETE",
        old_data=old_data,
        new_data=None,
        changed_by=username
    )
    db.add(history)
    db.commit()
    db.refresh(record)
    return record
