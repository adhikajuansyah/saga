import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { getBusinessCase } from "../api/businessCases";
import { createRecord, deleteRecord, exportRecords, listRecords, updateRecord } from "../api/records";
import type { BusinessCaseDetail, RecordItem } from "../types";
import DynamicForm from "../components/DynamicForm";
import DynamicTable from "../components/DynamicTable";
import { useAuth } from "../context/AuthContext";

const PAGE_SIZE = 20;

export default function RecordsPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user } = useAuth();
  const [businessCase, setBusinessCase] = useState<BusinessCaseDetail | null>(null);
  const [records, setRecords] = useState<RecordItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [editingRecord, setEditingRecord] = useState<RecordItem | null>(null);

  const canEdit = user?.role === "admin" || user?.role === "editor";

  useEffect(() => {
    if (!slug) return;
    getBusinessCase(slug).then(setBusinessCase);
  }, [slug]);

  function loadRecords() {
    if (!slug) return;
    setLoading(true);
    listRecords(slug, page, PAGE_SIZE, search)
      .then((data) => {
        setRecords(data.items);
        setTotal(data.total);
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadRecords();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, page, search]);

  if (!businessCase || !slug) return <div className="page">Loading...</div>;

  const fields = businessCase.field_definitions;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  async function handleCreate(values: Record<string, unknown>) {
    await createRecord(slug!, values);
    setShowCreate(false);
    loadRecords();
  }

  async function handleUpdate(values: Record<string, unknown>) {
    if (!editingRecord) return;
    await updateRecord(slug!, editingRecord.id, values);
    setEditingRecord(null);
    loadRecords();
  }

  async function handleDelete(record: RecordItem) {
    if (!confirm("Delete this record?")) return;
    await deleteRecord(slug!, record.id);
    loadRecords();
  }

  async function handleExport() {
    const blob = await exportRecords(slug!);
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${slug}_export.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  }

  return (
    <div className="page">
      <div className="page-header">
        <h1>{businessCase.name}</h1>
        <div className="header-actions">
          <input
            type="text"
            placeholder="Search..."
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
          />
          <button onClick={handleExport}>Export CSV</button>
          {canEdit && (
            <button onClick={() => setShowCreate((v) => !v)}>
              {showCreate ? "Cancel" : "Add Record"}
            </button>
          )}
        </div>
      </div>

      {showCreate && (
        <DynamicForm fields={fields} onSubmit={handleCreate} onCancel={() => setShowCreate(false)} submitLabel="Create" />
      )}

      {editingRecord && (
        <DynamicForm
          fields={fields}
          initialValues={editingRecord.data}
          onSubmit={handleUpdate}
          onCancel={() => setEditingRecord(null)}
          submitLabel="Update"
        />
      )}

      {loading ? (
        <div>Loading...</div>
      ) : (
        <>
          <DynamicTable
            fields={fields}
            records={records}
            canEdit={canEdit}
            onEdit={setEditingRecord}
            onDelete={handleDelete}
          />
          <div className="pagination">
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Previous
            </button>
            <span>
              Page {page} of {totalPages} ({total} records)
            </span>
            <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
              Next
            </button>
          </div>
        </>
      )}
    </div>
  );
}
