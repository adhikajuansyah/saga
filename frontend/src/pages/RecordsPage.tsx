import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getBusinessCase } from "../api/businessCases";
import { createRecord, deleteRecord, exportRecords, getRecordHistory, importRecords, listRecords, updateRecord } from "../api/records";
import type { BusinessCaseDetail, RecordHistoryItem, RecordItem } from "../types";
import DynamicForm from "../components/DynamicForm";
import DynamicTable from "../components/DynamicTable";
import { useAuth } from "../context/AuthContext";
import { extractErrorMessage } from "../api/errors";

const PAGE_SIZE = 20;

export default function RecordsPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user } = useAuth();
  const [businessCase, setBusinessCase] = useState<BusinessCaseDetail | null>(null);
  const [businessCaseError, setBusinessCaseError] = useState<string | null>(null);
  const [recordsError, setRecordsError] = useState<string | null>(null);
  const [records, setRecords] = useState<RecordItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [editingRecord, setEditingRecord] = useState<RecordItem | null>(null);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showImportMenu, setShowImportMenu] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const importMenuRef = useRef<HTMLDivElement>(null);
  const [sortBy, setSortBy] = useState<string | undefined>(undefined);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [historyRecord, setHistoryRecord] = useState<RecordItem | null>(null);
  const [historyLogs, setHistoryLogs] = useState<RecordHistoryItem[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const canEdit = ["superuser", "company_admin", "division_admin"].includes(user?.role ?? "");

  useEffect(() => {
    if (!slug) return;
    setBusinessCaseError(null);
    getBusinessCase(slug)
      .then(setBusinessCase)
      .catch((error) => setBusinessCaseError(extractErrorMessage(error, "Gagal memuat Mapping Workspace")));
  }, [slug]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (exportMenuRef.current && !exportMenuRef.current.contains(event.target as Node)) {
        setShowExportMenu(false);
      }
      if (importMenuRef.current && !importMenuRef.current.contains(event.target as Node)) {
        setShowImportMenu(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const loadRecords = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    setRecordsError(null);
    try {
      const data = await listRecords(slug, page, PAGE_SIZE, debouncedSearch, sortBy, sortDir);
      setRecords(data.items);
      setTotal(data.total);
    } catch (error) {
      setRecordsError(extractErrorMessage(error, "Gagal memuat records"));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, page, slug, sortBy, sortDir]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  function handleSort(column: string) {
    if (sortBy === column) setSortDir((current) => current === "asc" ? "desc" : "asc");
    else {
      setSortBy(column);
      setSortDir("asc");
    }
    setPage(1);
  }

  async function handleCreate(values: Record<string, unknown>) {
    await createRecord(slug!, values);
    setShowCreate(false);
    await loadRecords();
  }

  async function handleUpdate(values: Record<string, unknown>) {
    if (!editingRecord) return;
    await updateRecord(slug!, editingRecord.id, values);
    setEditingRecord(null);
    await loadRecords();
  }

  async function handleDelete(record: RecordItem) {
    if (!window.confirm(`Delete record #${record.id}? This record will remain available in its audit history.`)) return;
    await deleteRecord(slug!, record.id);
    await loadRecords();
  }

  async function handleHistory(record: RecordItem) {
    if (!slug) return;
    setHistoryRecord(record);
    try {
      setHistoryLogs(await getRecordHistory(slug, record.id));
      setShowHistory(true);
    } catch (error) {
      window.alert(extractErrorMessage(error, "Failed to load history"));
    }
  }

  async function handleExport(format: string) {
    setShowExportMenu(false);
    try {
      const blob = await exportRecords(slug!, format);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${slug}_export.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      window.alert(extractErrorMessage(error, "Gagal mengekspor data"));
    }
  }

  async function handleImport(event: React.ChangeEvent<HTMLInputElement>) {
    setShowImportMenu(false);
    const file = event.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      const result = await importRecords(slug!, file);
      window.alert(result.message);
      await loadRecords();
    } catch (error) {
      window.alert(extractErrorMessage(error, "Gagal mengimpor file"));
    } finally {
      setLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function renderChanges(oldData: Record<string, unknown> | null, newData: Record<string, unknown> | null, action: string) {
    if (action === "CREATE") return <span className="audit-note create">Data baru ditambahkan.</span>;
    if (action === "DELETE") return <span className="audit-note delete">Data dihapus (Soft Delete).</span>;
    if (!oldData || !newData) return <span>—</span>;

    const changes: React.ReactNode[] = [];
    const allKeys = Array.from(new Set([...Object.keys(oldData), ...Object.keys(newData)]));
    allKeys.forEach((key) => {
      if (oldData[key] !== newData[key]) {
        changes.push(
          <div key={key} className="audit-diff-row">
            <span className="audit-diff-key">{key}</span>
            <span className="audit-diff-old">{oldData[key] ? String(oldData[key]) : "(kosong)"}</span>
            <span className="audit-diff-arrow">→</span>
            <span className="audit-diff-new">{newData[key] ? String(newData[key]) : "(kosong)"}</span>
          </div>,
        );
      }
    });
    return changes.length > 0 ? <div className="audit-diff">{changes}</div> : <span className="audit-note">Tidak ada nilai data yang berubah.</span>;
  }

  if (businessCaseError) {
    return (
      <div className="page records-state-panel">
        <strong>Mapping Workspace tidak dapat dimuat</strong>
        <span>{businessCaseError}</span>
        <Link to="/mapping-workspaces">Kembali ke Mapping Workspaces</Link>
      </div>
    );
  }

  if (!businessCase || !slug) {
    return <div className="page records-loading"><span className="loading-ring" />Loading workspace...</div>;
  }

  const fields = businessCase.field_definitions;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const firstVisibleRecord = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const lastVisibleRecord = Math.min(page * PAGE_SIZE, total);

  return (
    <div className="page records-page">
      <nav className="records-breadcrumb" aria-label="Breadcrumb">
        <Link to="/mapping-workspaces">Mapping Workspaces</Link><span aria-hidden="true">/</span><span>{businessCase.name}</span>
      </nav>

      <section className="records-hero">
        <div className="records-hero-copy">
          <p className="records-eyebrow">Data mapping workspace</p>
          <h1>{businessCase.name}</h1>
          <p>{businessCase.description || "Manage, validate, and prepare this dataset for downstream data processing."}</p>
        </div>
        <div className="records-metrics" aria-label="Workspace summary">
          <div><strong>{total}</strong><span>Total records</span></div>
          <div><strong>{fields.length}</strong><span>Mapped fields</span></div>
        </div>
      </section>

      <section className="records-toolbar" aria-label="Record tools">
        <div className="records-search">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
          <input type="search" aria-label="Search records" placeholder={`Search in ${businessCase.name}...`} value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} />
          {loading && <span className="loading-ring small" aria-label="Loading records" />}
        </div>

        <div className="records-toolbar-actions">
            {canEdit && (
              <div className="records-action-dropdown" ref={importMenuRef}>
                <input type="file" accept=".xlsx" ref={fileInputRef} className="visually-hidden" onChange={handleImport} />
                <button type="button" className={`records-button secondary ${showImportMenu ? "active" : ""}`} onClick={() => setShowImportMenu((v) => !v)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M4 20h16" /></svg>Import
                </button>
                {showImportMenu && (
                  <div className="records-dropdown-menu">
                    <button type="button" className="records-dropdown-item" onClick={() => fileInputRef.current?.click()}>
                      <span>Excel</span>
                      <span className="format-badge excel">.xlsx</span>
                    </button>
                  </div>
                )}
              </div>
            )}
            <div className="records-action-dropdown" ref={exportMenuRef}>
              <button type="button" className={`records-button secondary ${showExportMenu ? "active" : ""}`} onClick={() => setShowExportMenu((v) => !v)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v12M7 11l5 5 5-5M4 20h16" /></svg>Export
              </button>
              {showExportMenu && (
                <div className="records-dropdown-menu">
                  <button type="button" className="records-dropdown-item" onClick={() => handleExport("csv")}>
                    <span>CSV</span>
                    <span className="format-badge csv">.csv</span>
                  </button>
                  <button type="button" className="records-dropdown-item" onClick={() => handleExport("xlsx")}>
                    <span>Excel</span>
                    <span className="format-badge excel">.xlsx</span>
                  </button>
                </div>
              )}
            </div>
          {canEdit && (
            <button type="button" className={`records-button primary${showCreate ? " is-close" : ""}`} onClick={() => { setEditingRecord(null); setShowCreate((visible) => !visible); }}>
              {showCreate ? (
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12" /></svg>
              ) : (
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
              )}
              {showCreate ? "Close form" : "Add record"}
            </button>
          )}
        </div>
      </section>

      {showCreate && (
        <section className="record-form-panel">
          <div className="record-form-heading"><div><span>New entry</span><h2>Add record</h2></div><p>Complete the fields defined for {businessCase.name}.</p></div>
          <DynamicForm fields={fields} onSubmit={handleCreate} onCancel={() => setShowCreate(false)} submitLabel="Create record" />
        </section>
      )}

      {editingRecord && (
        <section className="record-form-panel">
          <div className="record-form-heading"><div><span>Record #{editingRecord.id}</span><h2>Edit record</h2></div><p>Update the mapped values and save your changes.</p></div>
          <DynamicForm fields={fields} initialValues={editingRecord.data} onSubmit={handleUpdate} onCancel={() => setEditingRecord(null)} submitLabel="Save changes" />
        </section>
      )}

      {recordsError && <div className="records-inline-error" role="alert"><span>{recordsError}</span><button type="button" onClick={loadRecords}>Try again</button></div>}

      <section className={`records-table-card${loading ? " is-loading" : ""}`}>
        <header className="records-table-heading"><div><p>Dataset</p><h2>All records</h2></div><span>{total} {total === 1 ? "record" : "records"}</span></header>
        <DynamicTable
          fields={fields}
          records={records}
          canEdit={canEdit}
          onEdit={(record) => { setShowCreate(false); setEditingRecord(record); window.scrollTo({ top: 0, behavior: "smooth" }); }}
          onDelete={handleDelete}
          onHistory={handleHistory}
          sortColumn={sortBy}
          sortDirection={sortDir}
          onSort={handleSort}
          emptyTitle={search ? "No matching records" : "No records yet"}
          emptyDescription={search ? `Try another keyword or clear “${search}”.` : `Add the first record to ${businessCase.name}.`}
        />
        <footer className="records-pagination">
          <span>Showing <strong>{firstVisibleRecord}–{lastVisibleRecord}</strong> of <strong>{total}</strong></span>
          <div>
            <button type="button" className="pagination-button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)} aria-label="Previous page">←</button>
            <span>Page <strong>{page}</strong> of {totalPages}</span>
            <button type="button" className="pagination-button" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)} aria-label="Next page">→</button>
          </div>
        </footer>
      </section>

      {showHistory && historyRecord && (
        <div className="modal-overlay" onClick={() => setShowHistory(false)}>
          <div className="modal records-history-modal" role="dialog" aria-modal="true" aria-labelledby="history-title" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <div><span className="modal-kicker">Audit trail</span><h2 id="history-title">Record #{historyRecord.id}</h2></div>
              <button className="secondary" type="button" onClick={() => setShowHistory(false)}>Close</button>
            </div>
            <div className="table-responsive">
              <table className="dynamic-table audit-table">
                <thead><tr><th>Action</th><th>User</th><th>Timestamp</th><th>Changes</th></tr></thead>
                <tbody>
                  {historyLogs.map((log) => (
                    <tr key={log.id}>
                      <td><span className={`audit-action audit-action-${log.action.toLowerCase()}`}>{log.action}</span></td>
                      <td>{log.changed_by || "—"}</td>
                      <td>{new Date(log.changed_at.endsWith("Z") ? log.changed_at : `${log.changed_at}Z`).toLocaleString("id-ID", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" })}</td>
                      <td>{renderChanges(log.old_data, log.new_data, log.action)}</td>
                    </tr>
                  ))}
                  {historyLogs.length === 0 && <tr><td colSpan={4} className="empty-row">No history records found.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
