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
  emptyTitle?: string;
  emptyDescription?: string;
}

type TableIconName = "sort" | "edit" | "delete" | "history" | "empty";

function TableIcon({ name }: { name: TableIconName }) {
  const paths = {
    sort: <path d="m8 9 4-4 4 4M16 15l-4 4-4-4" />,
    edit: <path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z" />,
    delete: <path d="M3 6h18M8 6V4h8v2M19 6l-1 15H6L5 6M10 11v5M14 11v5" />,
    history: <path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2" />,
    empty: <path d="M4 6.5 12 3l8 3.5v11L12 21l-8-3.5ZM4 6.5l8 3.5 8-3.5M12 10v11" />,
  };

  return <svg className="table-icon" viewBox="0 0 24 24" aria-hidden="true">{paths[name]}</svg>;
}

function formatDate(value: unknown) {
  if (!value) return null;
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric" }).format(date);
}

function renderFieldValue(field: FieldDefinition, value: unknown) {
  if (field.field_type === "checkbox") {
    return <span className={`data-status ${value ? "is-yes" : "is-no"}`}><span aria-hidden="true" />{value ? "Yes" : "No"}</span>;
  }
  if (value === undefined || value === null || value === "") return <span className="data-empty">—</span>;
  if (field.field_type === "date") return formatDate(value);
  if (field.field_type === "number" && typeof value === "number") return new Intl.NumberFormat("id-ID").format(value);
  if (field.field_type === "dropdown") return <span className="data-chip">{String(value)}</span>;
  return <span className="data-text" title={String(value)}>{String(value)}</span>;
}

function SortableHeading({ column, label, sortColumn, sortDirection, onSort }: {
  column: string;
  label: string;
  sortColumn?: string;
  sortDirection?: "asc" | "desc";
  onSort: (column: string) => void;
}) {
  const active = sortColumn === column;
  return (
    <th aria-sort={active ? (sortDirection === "asc" ? "ascending" : "descending") : "none"}>
      <button type="button" className={`table-sort${active ? " active" : ""}`} onClick={() => onSort(column)} aria-label={`Sort by ${label}`}>
        <span>{label}</span><TableIcon name="sort" />
      </button>
    </th>
  );
}

export default function DynamicTable({ fields, records, canEdit, onEdit, onDelete, onHistory, sortColumn, sortDirection, onSort, emptyTitle = "No records yet", emptyDescription = "Add the first record to start building this dataset." }: DynamicTableProps) {
  const columnCount = fields.length + 3 + (canEdit ? 1 : 0);

  return (
    <div className="table-responsive records-table-scroll">
      <table className="dynamic-table records-table">
        <thead>
          <tr>
            <SortableHeading column="id" label="ID" sortColumn={sortColumn} sortDirection={sortDirection} onSort={onSort} />
            {fields.map((field) => <SortableHeading key={field.field_name} column={field.field_name} label={field.field_label} sortColumn={sortColumn} sortDirection={sortDirection} onSort={onSort} />)}
            <SortableHeading column="created_by" label="Created by" sortColumn={sortColumn} sortDirection={sortDirection} onSort={onSort} />
            <SortableHeading column="updated_by" label="Updated by" sortColumn={sortColumn} sortDirection={sortDirection} onSort={onSort} />
            {canEdit && <th className="sticky-actions"><span className="actions-heading">Actions</span></th>}
          </tr>
        </thead>
        <tbody>
          {records.length === 0 && (
            <tr><td colSpan={columnCount} className="empty-row records-empty-cell"><span className="records-empty-icon"><TableIcon name="empty" /></span><strong>{emptyTitle}</strong><span>{emptyDescription}</span></td></tr>
          )}
          {records.map((record) => (
            <tr key={record.id}>
              <td><span className="record-id">#{record.id}</span></td>
              {fields.map((field) => <td key={field.field_name}>{renderFieldValue(field, record.data[field.field_name])}</td>)}
              <td><span className="record-owner"><span className="record-owner-avatar">{record.created_by?.charAt(0).toUpperCase() || "—"}</span>{record.created_by || "Unknown"}</span></td>
              <td>{record.updated_by ? <span className="record-owner compact">{record.updated_by}</span> : <span className="data-empty">—</span>}</td>
              {canEdit && (
                <td className="actions-cell sticky-actions">
                  <button type="button" className="table-action" onClick={() => onEdit(record)} title="Edit record" aria-label={`Edit record ${record.id}`}><TableIcon name="edit" /></button>
                  <button type="button" className="table-action" onClick={() => onHistory(record)} title="View history" aria-label={`View history for record ${record.id}`}><TableIcon name="history" /></button>
                  <button type="button" className="table-action danger" onClick={() => onDelete(record)} title="Delete record" aria-label={`Delete record ${record.id}`}><TableIcon name="delete" /></button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
