import csv
import io
import openpyxl
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.utils import get_column_letter

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.core.authorization import ensure_business_case_access
from app.crud import business_case as bc_crud
from app.crud import field_definition as field_crud
from app.models.record import Record
from app.core.deps import get_current_user
from app.database import get_db
from app.models.user import User

router = APIRouter(prefix="/mapping-workspaces/{slug}/export", tags=["mapping-workspace-export"])


@router.get("")
def export_records(
    slug: str,
    format: str = Query("csv"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    business_case = bc_crud.get_business_case_by_slug(db, slug)
    if not business_case:
        raise HTTPException(status_code=404, detail="Mapping workspace not found")

    ensure_business_case_access(current_user, business_case)

    fields = field_crud.get_field_definitions(db, business_case.id)
    records = (
        db.query(Record)
        .filter(Record.business_case_id == business_case.id, Record.is_active.is_(True))
        .order_by(Record.id)
        .all()
    )

    if format.lower() == "xlsx":
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "Data"
        
        # Tulis Header
        for col_idx, f in enumerate(fields, start=1):
            header_text = f"{f.field_name} (YYYY-MM-DD)" if f.field_type == "date" else f.field_name
            cell = ws.cell(row=1, column=col_idx, value=header_text)
            
            col_letter = get_column_letter(col_idx)
            # Lebarkan kolom agar header tidak terpotong
            ws.column_dimensions[col_letter].width = len(header_text) + 5
            
            # Tambahkan Dropdown (Data Validation) jika tipe dropdown
            if f.field_type == "dropdown" and f.options:
                options_str = '"{}"'.format(','.join(f.options))
                if len(options_str) <= 255:
                    dv = DataValidation(type="list", formula1=options_str, allow_blank=True)
                    col_letter = get_column_letter(col_idx)
                    dv.add(f"{col_letter}2:{col_letter}1048576")
                    ws.add_data_validation(dv)
                    
            # Tambahkan Validasi Tanggal dan Tooltip jika tipe date
            elif f.field_type == "date":
                # Validasi agar hanya menerima tanggal
                dv = DataValidation(type="date", operator="between", formula1='"1900-01-01"', formula2='"2099-12-31"', allow_blank=True)
                dv.error = "Harap masukkan tanggal yang valid dengan format YYYY-MM-DD"
                dv.errorTitle = "Format Tanggal Salah"
                dv.prompt = "Ketik tanggal dengan format: YYYY-MM-DD (Contoh: 2026-07-30)"
                dv.promptTitle = "Input Tanggal"
                
                col_letter = get_column_letter(col_idx)
                dv.add(f"{col_letter}2:{col_letter}1048576")
                ws.add_data_validation(dv)
                # Paksa kolom ini menggunakan format tanggal secara visual di Excel
                ws.column_dimensions[col_letter].number_format = 'yyyy-mm-dd'
            
            # Paksa kolom Teks (seperti nomor telepon) menggunakan format Text '@' agar awalan 0 tidak hilang
            elif f.field_type == "text":
                ws.column_dimensions[col_letter].number_format = '@'
        
        # Tulis Data
        for row_idx, record in enumerate(records, start=2):
            for col_idx, f in enumerate(fields, start=1):
                val = record.data.get(f.field_name, "")
                cell = ws.cell(row=row_idx, column=col_idx, value=val)
                if f.field_type == "date" and val:
                    cell.number_format = 'yyyy-mm-dd'
                elif f.field_type == "text":
                    cell.number_format = '@'
                
        # Simpan ke byte buffer
        buffer = io.BytesIO()
        wb.save(buffer)
        buffer.seek(0)
        
        return StreamingResponse(
            iter([buffer.getvalue()]),
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f"attachment; filename={business_case.slug}_export.xlsx"},
        )

    # Fallback to CSV
    buffer = io.StringIO()
    buffer.write('\ufeff')
    
    export_fieldnames = []
    for f in fields:
        if f.field_type == "date":
            export_fieldnames.append(f"{f.field_name} (YYYY-MM-DD)")
        else:
            export_fieldnames.append(f.field_name)
            
    writer = csv.DictWriter(buffer, fieldnames=export_fieldnames, delimiter=';')
    writer.writeheader()
    
    for record in records:
        row = {}
        for f, export_name in zip(fields, export_fieldnames):
            row[export_name] = record.data.get(f.field_name, "")
        writer.writerow(row)

    buffer.seek(0)
    return StreamingResponse(
        iter([buffer.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={business_case.slug}_export.csv"},
    )



