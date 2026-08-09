import csv
import io

from fastapi import APIRouter, Depends, HTTPException, Query, status, UploadFile, File
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.crud import business_case as bc_crud
from app.crud import field_definition as field_crud
from app.crud import record as crud
from app.core.deps import get_current_user, require_member
from app.database import get_db
from app.models.user import User, UserRole

from app.models.history import RecordHistory
from app.schemas.record import RecordCreate, RecordOut, RecordPage, RecordUpdate, RecordHistoryOut
from app.schemas.validators import validate_record_data

router = APIRouter(prefix="/mapping-workspaces/{slug}/records", tags=["mapping-workspace-records"])


def _validation_error_detail(exc: ValidationError) -> list[dict]:
    return [
        {"loc": error["loc"], "msg": error["msg"], "type": error["type"]}
        for error in exc.errors()
    ]


def _get_business_case_and_fields(db: Session, slug: str, current_user: User | None = None):
    business_case = bc_crud.get_business_case_by_slug(db, slug)
    if not business_case:
        raise HTTPException(status_code=404, detail="Mapping workspace not found")
    if current_user and current_user.role != UserRole.superuser:
        if current_user.role == UserRole.company_admin:
            if business_case.division.company_id != current_user.company_id:
                raise HTTPException(status_code=403, detail="Access to this mapping workspace is not permitted")
        else:
            if business_case.division_id != current_user.division_id:
                raise HTTPException(status_code=403, detail="Access to this mapping workspace is not permitted")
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
    sort_by: str | None = None,
    sort_dir: str = "desc",
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    business_case, _fields = _get_business_case_and_fields(db, slug, current_user)
    total, items = crud.list_records(db, business_case.id, page, page_size, search, include_inactive=False, sort_by=sort_by, sort_dir=sort_dir)
    return RecordPage(total=total, page=page, page_size=page_size, items=items)


@router.post("", response_model=RecordOut, status_code=status.HTTP_201_CREATED)
def create_record(
    slug: str,
    payload: RecordCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_member),
):
    business_case, fields = _get_business_case_and_fields(db, slug, current_user)
    try:
        validated = validate_record_data(fields, payload.data, partial=False)
    except ValidationError as exc:
        raise HTTPException(status_code=422, detail=_validation_error_detail(exc))

    _check_unique_fields(db, business_case.id, fields, validated)
    return crud.create_record(db, business_case.id, validated, current_user.username)


@router.post("/import", status_code=status.HTTP_201_CREATED)
def import_records(
    slug: str,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_member),
):
    business_case, fields = _get_business_case_and_fields(db, slug, current_user)
    
    if file.filename.endswith(".xlsx"):
        try:
            import openpyxl
            wb = openpyxl.load_workbook(file.file, data_only=True)
            ws = wb.active
            excel_rows = list(ws.iter_rows(values_only=True))
            if not excel_rows:
                raise ValueError("File Excel kosong.")
            # Normalisasi nama kolom untuk menghapus petunjuk YYYY-MM-DD jika ada
            headers = [str(h).replace(" (YYYY-MM-DD)", "") if h else "" for h in excel_rows[0]]
            rows = []
            for r in excel_rows[1:]:
                if all(cell is None or str(cell).strip() == "" for cell in r):
                    continue
                row_dict = {}
                for i, cell in enumerate(r):
                    if i < len(headers) and headers[i]:
                        if hasattr(cell, 'strftime'):
                            # Jika openpyxl membacanya sebagai objek datetime (karena format cell excel)
                            str_val = cell.strftime('%Y-%m-%d')
                        else:
                            str_val = str(cell) if cell is not None else ""
                        row_dict[str(headers[i])] = str_val
                rows.append(row_dict)
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Gagal membaca Excel: {str(e)}")
    elif file.filename.endswith(".csv"):
        try:
            content = file.file.read()
            text = content.decode("utf-8-sig")
            first_line = text.split('\n')[0]
            delimiter = ';' if ';' in first_line else ','
            reader = csv.DictReader(io.StringIO(text), delimiter=delimiter)
            # Normalisasi nama kolom untuk menghapus petunjuk YYYY-MM-DD jika ada
            if reader.fieldnames:
                reader.fieldnames = [str(h).replace(" (YYYY-MM-DD)", "") if h else "" for h in reader.fieldnames]
            rows = list(reader)
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Gagal membaca CSV: {str(e)}")
    else:
        raise HTTPException(status_code=400, detail="Format file tidak valid. Harap unggah file .csv atau .xlsx")
        
    actions_to_perform = []
    unique_values_in_file = {}
    for f in fields:
        rule = f.validation_rule or {}
        if rule.get("unique"):
            unique_values_in_file[f.field_name] = set()

    for i, row in enumerate(rows, start=2):
        existing_record = None
        record_id = None
        
        # Coba cari data lama di database berdasarkan Kolom Unik
        for f in fields:
            rule = f.validation_rule or {}
            if rule.get("unique"):
                val = row.get(f.field_name)
                if val is not None and str(val).strip():
                    matched_record = crud.find_active_by_field_value(db, business_case.id, f.field_name, str(val).strip())
                    if matched_record:
                        existing_record = matched_record
                        record_id = existing_record.id
                        break # Ditemukan data lama, langsung jadikan target Update

        try:
            cleaned_row = {k: v for k, v in row.items() if v != ""}
            # Gunakan partial=True untuk update, agar jika field tidak ada di CSV (karena dihapus user), dia tidak ditimpa
            # Tapi karena ini CSV, semua kolom pasti ada, sehingga kita tetap validasi ketat
            validated = validate_record_data(fields, cleaned_row, partial=False)
        except ValidationError as exc:
            err_details = _validation_error_detail(exc)
            err_msg = err_details[0]["msg"]
            if err_msg.startswith("Value error, "):
                err_msg = err_msg.replace("Value error, ", "", 1)
            err_col = err_details[0]["loc"][0]
            raise HTTPException(status_code=422, detail=f"Error di baris {i}: Pada kolom '{err_col}', {err_msg}")

        for f_name, seen_values in unique_values_in_file.items():
            val = validated.get(f_name)
            if val is not None:
                if val in seen_values:
                    raise HTTPException(status_code=400, detail=f"Error di baris {i}: Kolom '{f_name}' nilainya '{val}' duplikat di dalam file CSV ini.")
                seen_values.add(val)
                
        try:
            _check_unique_fields(db, business_case.id, fields, validated, record_id=record_id)
        except HTTPException as he:
            raise HTTPException(status_code=400, detail=f"Error di baris {i}: {he.detail}")
            
        if existing_record:
            actions_to_perform.append({"action": "update", "record": existing_record, "data": validated})
        else:
            actions_to_perform.append({"action": "create", "data": validated})

    updated_count = 0
    created_count = 0
    for action in actions_to_perform:
        if action["action"] == "update":
            crud.update_record(db, action["record"], action["data"], current_user.username)
            updated_count += 1
        elif action["action"] == "create":
            crud.create_record(db, business_case.id, action["data"], current_user.username)
            created_count += 1
        
    return {"message": f"Berhasil mengupdate {updated_count} baris lama dan menambah {created_count} baris baru.", "count": updated_count + created_count}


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
    current_user: User = Depends(require_member),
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
    current_user: User = Depends(require_member),
):
    business_case, _fields = _get_business_case_and_fields(db, slug, current_user)
    record = crud.get_record(db, record_id, business_case.id)
    if not record:
        raise HTTPException(status_code=404, detail="Record not found")
    return crud.soft_delete_record(db, record, current_user.username)


@router.get("/{record_id}/history", response_model=list[RecordHistoryOut])
def get_record_history(
    slug: str, record_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)
):
    business_case, _fields = _get_business_case_and_fields(db, slug, current_user)
    
    # Make sure record belongs to this BC
    record = db.query(crud.Record).filter(
        crud.Record.id == record_id, 
        crud.Record.business_case_id == business_case.id
    ).first()
    
    if not record:
        raise HTTPException(status_code=404, detail="Record not found")
        
    history = db.query(RecordHistory).filter(
        RecordHistory.record_id == record_id
    ).order_by(RecordHistory.changed_at.desc()).limit(10).all()
    
    return history
