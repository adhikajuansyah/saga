import type { FieldDefinition, RecordItem } from "../types";

interface DynamicTableProps {
  fields: FieldDefinition[];
  records: RecordItem[];
  canEdit: boolean;
  onEdit: (record: RecordItem) => void;
  onDelete: (record: RecordItem) => void;
  onHistory: (record: RecordItem) => void;
  sortColumn?: string;
  sortDirection?: "asc" | "desc";
  onSort: (column: string) => void;
}

export default function DynamicTable({ fields, records, canEdit, onEdit, onDelete, onHistory, sortColumn, sortDirection, onSort }: DynamicTableProps) {
  return (
    <div className="table-responsive">
      <table className="dynamic-table">
        <thead>
        <tr>
          {fields.map((field) => (
            <th 
              key={field.field_name}
              onClick={() => onSort(field.field_name)}
              style={{ cursor: "pointer", userSelect: "none" }}
            >
              {field.field_label}
              {sortColumn === field.field_name ? (
                sortDirection === "asc" ? " ▲" : " ▼"
              ) : (
                <span style={{ opacity: 0.2 }}> ↕</span>
              )}
            </th>
          ))}
          
          {/* Kolom Sistem */}
          <th onClick={() => onSort("created_by")} style={{ cursor: "pointer", userSelect: "none" }}>
            Created By
            {sortColumn === "created_by" ? (sortDirection === "asc" ? " ▲" : " ▼") : <span style={{ opacity: 0.2 }}> ↕</span>}
          </th>
          <th onClick={() => onSort("updated_by")} style={{ cursor: "pointer", userSelect: "none" }}>
            Updated By
            {sortColumn === "updated_by" ? (sortDirection === "asc" ? " ▲" : " ▼") : <span style={{ opacity: 0.2 }}> ↕</span>}
          </th>

          {canEdit && <th className="sticky-actions">Actions</th>}
        </tr>
      </thead>
      <tbody>
        {records.length === 0 && (
          <tr>
            <td colSpan={fields.length + 2 + (canEdit ? 1 : 0)} className="empty-row">
              No records found
            </td>
          </tr>
        )}
        {records.map((record) => (
          <tr key={record.id}>
            {fields.map((field) => (
              <td key={field.field_name}>
                {field.field_type === "checkbox"
                  ? record.data[field.field_name]
                    ? "Yes"
                    : "No"
                  : String(record.data[field.field_name] ?? "")}
              </td>
            ))}
            
            {/* Nilai Kolom Sistem */}
            <td>{record.created_by || "-"}</td>
            <td>{record.updated_by || "-"}</td>

            {canEdit && (
              <td className="actions-cell sticky-actions">
                <button onClick={() => onEdit(record)}>Edit</button>
                <button onClick={() => onDelete(record)} className="danger">
                  Delete
                </button>
                <button onClick={() => onHistory(record)} style={{ background: "#6b7280", borderColor: "#4b5563" }}>
                  Log
                </button>
              </td>
            )}
          </tr>
        ))}
      </tbody>
      </table>
    </div>
  );
}
