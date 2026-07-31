import React, { useEffect, useState, useRef } from "react";
import { useParams } from "react-router-dom";
import { getBusinessCase } from "../api/businessCases";
import { createRecord, deleteRecord, exportRecords, listRecords, updateRecord, importRecords, getRecordHistory } from "../api/records";
import type { BusinessCaseDetail, RecordItem, RecordHistoryItem } from "../types";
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
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [editingRecord, setEditingRecord] = useState<RecordItem | null>(null);
  const [exportFormat, setExportFormat] = useState("xlsx");
  const [sortBy, setSortBy] = useState<string | undefined>(undefined);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const [historyRecord, setHistoryRecord] = useState<RecordItem | null>(null);
  const [historyLogs, setHistoryLogs] = useState<RecordHistoryItem[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const canEdit = user?.role === "admin" || user?.role === "editor";

  useEffect(() => {
    if (!slug) return;
    getBusinessCase(slug).then(setBusinessCase);
  }, [slug]);

  async function loadRecords() {
    if (!slug) return;
    setLoading(true);
    try {
      const data = await listRecords(slug, page, PAGE_SIZE, debouncedSearch, sortBy, sortDir);
      setRecords(data.items);
      setTotal(data.total);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    loadRecords();
  }, [slug, page, debouncedSearch, sortBy, sortDir]);

  const handleSort = (column: string) => {
    if (sortBy === column) {
      setSortDir(sortDir === "asc" ? "desc" : "asc");
    } else {
      setSortBy(column);
      setSortDir("asc");
    }
    setPage(1);
  };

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

  async function handleHistory(record: RecordItem) {
    if (!slug) return;
    setHistoryRecord(record);
    try {
      const logs = await getRecordHistory(slug, record.id);
      setHistoryLogs(logs);
      setShowHistory(true);
    } catch (err: any) {
      alert("Failed to load history: " + (err.response?.data?.detail || err.message));
    }
  }

  async function handleExport() {
    const blob = await exportRecords(slug!, exportFormat);
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${slug}_export.${exportFormat}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  }

  async function handleImport(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    
    setLoading(true);
    try {
      const res = await importRecords(slug!, file);
      alert(res.message);
      loadRecords();
    } catch (err: any) {
      alert(err.response?.data?.detail || "Gagal mengimport file");
    } finally {
      setLoading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  const renderChanges = (oldData: any, newData: any, action: string) => {
    if (action === "CREATE") {
      return <span style={{ color: "#166534", fontStyle: "italic" }}>Data baru ditambahkan.</span>;
    }
    if (action === "DELETE") {
      return <span style={{ color: "#991b1b", fontStyle: "italic" }}>Data dihapus (Soft Delete).</span>;
    }
    
    if (!oldData || !newData) return <span>-</span>;
    
    const changes: React.ReactNode[] = [];
    const allKeys = Array.from(new Set([...Object.keys(oldData), ...Object.keys(newData)]));
    
    allKeys.forEach(key => {
      const oldVal = oldData[key];
      const newVal = newData[key];
      if (oldVal !== newVal) {
        changes.push(
          <div key={key} style={{ marginBottom: "6px", fontSize: "13px" }}>
            <span style={{ fontWeight: "bold", background: "#f3f4f6", padding: "2px 6px", borderRadius: "4px", marginRight: "8px", border: "1px solid #e5e7eb" }}>{key}</span>
            <span style={{ color: "#ef4444", textDecoration: "line-through" }}>{oldVal ? String(oldVal) : "(kosong)"}</span>
            <span style={{ margin: "0 8px", color: "#6b7280" }}>➔</span>
            <span style={{ color: "#10b981", fontWeight: "bold" }}>{newVal ? String(newVal) : "(kosong)"}</span>
          </div>
        );
      }
    });
    
    if (changes.length === 0) return <span style={{ color: "#6b7280", fontStyle: "italic" }}>Tidak ada nilai data yang berubah.</span>;
    return <div style={{ display: "flex", flexDirection: "column" }}>{changes}</div>;
  };

  return (
    <div className="page">
      <div className="page-header">
        <h1>{businessCase.name}</h1>
        <div className="header-actions">
          <div style={{ position: "relative", display: "inline-block" }}>
            <input
              type="text"
              placeholder="Search..."
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
            />
            {loading && (
              <span style={{ position: "absolute", right: "10px", top: "50%", transform: "translateY(-50%)", fontSize: "12px", color: "#888" }}>
                ⏳
              </span>
            )}
          </div>
          
          {canEdit && (
            <>
              <input 
                type="file" 
                accept=".csv, .xlsx" 
                ref={fileInputRef} 
                style={{ display: "none" }} 
                onChange={handleImport} 
              />
              <button onClick={() => fileInputRef.current?.click()}>Import Data</button>
            </>
          )}
          
          <select value={exportFormat} onChange={(e) => setExportFormat(e.target.value)}>
            <option value="xlsx">Excel (.xlsx)</option>
            <option value="csv">CSV (.csv)</option>
          </select>
          <button onClick={handleExport}>Export Data</button>
          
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

      <>
          <DynamicTable
            fields={fields}
            records={records}
            canEdit={canEdit}
            onEdit={setEditingRecord}
            onDelete={handleDelete}
            onHistory={handleHistory}
            sortColumn={sortBy}
            sortDirection={sortDir}
            onSort={handleSort}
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
        
      {showHistory && historyRecord && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: 20 }}>
          <div style={{ background: "#fff", padding: 24, borderRadius: 8, maxWidth: 900, width: "100%", maxHeight: "80vh", overflowY: "auto", boxShadow: "0 10px 25px rgba(0,0,0,0.2)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <h2 style={{ margin: 0 }}>Audit Trail (Record ID: {historyRecord.id})</h2>
              <button onClick={() => setShowHistory(false)} style={{ background: "#e5e7eb", color: "#374151", border: "none" }}>Close</button>
            </div>
            <table className="dynamic-table">
              <thead>
                <tr>
                  <th colSpan={3} style={{ textAlign: "center", background: "#f9fafb", borderRight: "2px solid #e5e7eb" }}>LOG</th>
                  <th style={{ textAlign: "center", background: "#f0fdf4" }}>CHANGES</th>
                </tr>
                <tr>
                  <th style={{ width: 100 }}>Action</th>
                  <th style={{ width: 120 }}>User</th>
                  <th style={{ width: 180, borderRight: "2px solid #e5e7eb" }}>Timestamp</th>
                  <th>Detail Perubahan</th>
                </tr>
              </thead>
              <tbody>
                {historyLogs.map((log, index) => (
                  <tr key={index}>
                    <td>
                      <span style={{ 
                        background: log.action === "CREATE" ? "#dcfce7" : log.action === "UPDATE" ? "#fef08a" : "#fee2e2", 
                        color: log.action === "CREATE" ? "#166534" : log.action === "UPDATE" ? "#854d0e" : "#991b1b",
                        padding: "4px 8px", borderRadius: 4, fontWeight: "bold", fontSize: 12
                      }}>
                        {log.action}
                      </span>
                    </td>
                    <td>{log.changed_by}</td>
                    <td style={{ borderRight: "2px solid #e5e7eb" }}>{new Date(log.changed_at.endsWith("Z") ? log.changed_at : log.changed_at + "Z").toLocaleString("id-ID", { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' })}</td>
                    <td>{renderChanges(log.old_data, log.new_data, log.action)}</td>
                  </tr>
                ))}
                {historyLogs.length === 0 && (
                  <tr><td colSpan={5} className="empty-row">No history records found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
