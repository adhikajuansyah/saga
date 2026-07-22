import type { FieldDefinition, RecordItem } from "../types";

interface DynamicTableProps {
  fields: FieldDefinition[];
  records: RecordItem[];
  canEdit: boolean;
  onEdit: (record: RecordItem) => void;
  onDelete: (record: RecordItem) => void;
}

export default function DynamicTable({ fields, records, canEdit, onEdit, onDelete }: DynamicTableProps) {
  return (
    <table className="dynamic-table">
      <thead>
        <tr>
          {fields.map((field) => (
            <th key={field.field_name}>{field.field_label}</th>
          ))}
          {canEdit && <th>Actions</th>}
        </tr>
      </thead>
      <tbody>
        {records.length === 0 && (
          <tr>
            <td colSpan={fields.length + (canEdit ? 1 : 0)} className="empty-row">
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
            {canEdit && (
              <td className="actions-cell">
                <button onClick={() => onEdit(record)}>Edit</button>
                <button onClick={() => onDelete(record)} className="danger">
                  Delete
                </button>
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
