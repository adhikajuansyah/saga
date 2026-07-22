import csv
import io

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.crud import business_case as bc_crud
from app.crud import field_definition as field_crud
from app.models.record import Record
from app.core.deps import get_current_user
from app.database import get_db

router = APIRouter(prefix="/business-cases/{slug}/export", tags=["export"])


@router.get("")
def export_records(slug: str, db: Session = Depends(get_db), _=Depends(get_current_user)):
    business_case = bc_crud.get_business_case_by_slug(db, slug)
    if not business_case:
        raise HTTPException(status_code=404, detail="Business case not found")

    fields = field_crud.get_field_definitions(db, business_case.id)
    records = (
        db.query(Record)
        .filter(Record.business_case_id == business_case.id, Record.is_active.is_(True))
        .order_by(Record.id)
        .all()
    )

    buffer = io.StringIO()
    fieldnames = ["id", "created_by", "created_at", "updated_by", "updated_at"] + [
        f.field_name for f in fields
    ]
    writer = csv.DictWriter(buffer, fieldnames=fieldnames)
    writer.writeheader()
    for record in records:
        row = {
            "id": record.id,
            "created_by": record.created_by,
            "created_at": record.created_at.isoformat() if record.created_at else "",
            "updated_by": record.updated_by,
            "updated_at": record.updated_at.isoformat() if record.updated_at else "",
        }
        for f in fields:
            row[f.field_name] = record.data.get(f.field_name, "")
        writer.writerow(row)

    buffer.seek(0)
    return StreamingResponse(
        iter([buffer.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={business_case.slug}_export.csv"},
    )
