import { useEffect, useState, type FormEvent } from "react";
import { listCompanies, createCompany, updateCompany, deleteCompany } from "../api/organizations";
import { getSystemLogs, type SystemLog } from "../api/logs";
import { extractErrorMessage } from "../api/errors";
import type { Company } from "../types";

import SystemLogViewer from "../components/SystemLogViewer";

export default function CompaniesPage() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [editingCompany, setEditingCompany] = useState<{ id: number; name: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  const [viewingLogsFor, setViewingLogsFor] = useState<Company | null>(null);
  const [logs, setLogs] = useState<SystemLog[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  function load() {
    setLoading(true);
    listCompanies()
      .then(setCompanies)
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      await createCompany({ name });
      setName("");
      setShowForm(false);
      load();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to create company"));
    }
  }

  async function handleUpdate(event: FormEvent) {
    event.preventDefault();
    if (!editingCompany || !editingCompany.name.trim()) return;
    setEditError(null);
    setSaving(true);
    try {
      await updateCompany(editingCompany.id, { name: editingCompany.name.trim() });
      setEditingCompany(null);
      load();
    } catch (err) {
      setEditError(extractErrorMessage(err, "Failed to update company"));
    } finally {
      setSaving(false);
    }
  }


  async function handleDelete(id: number, companyName: string) {
    if (!confirm(`Delete company "${companyName}"? This will also delete its divisions, business cases, and users.`)) return;
    setActionError(null);
    try {
      await deleteCompany(id);
      load();
    } catch (err) {
      setActionError(extractErrorMessage(err, "Failed to delete company"));
    }
  }

  async function handleViewLogs(companyItem: Company) {
    setViewingLogsFor(companyItem);
    setLoadingLogs(true);
    setLogs([]);
    try {
      const fetchedLogs = await getSystemLogs("company", companyItem.id);
      setLogs(fetchedLogs);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingLogs(false);
    }
  }

  if (loading) return <div className="page">Loading...</div>;

  return (
    <div className="page">
      <div className="page-header">
        <h1>Companies Management</h1>
        <button onClick={() => setShowForm((v) => !v)}>
          {showForm ? "Cancel" : "New Company"}
        </button>
      </div>

      {showForm && (
        <form className="inline-form" onSubmit={handleCreate}>
          <div className="form-row">
            <label>Company Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          {error && <div className="form-error">{error}</div>}
          <div className="form-actions">
            <button type="submit">Create</button>
          </div>
        </form>
      )}

      {actionError && <div className="form-error">{actionError}</div>}

      <div className="table-responsive">
        <table className="dynamic-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Created At (DD-MM-YYYY)</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {companies.map((c) => (
              <tr key={c.id}>
                <td>{c.name}</td>
                <td>{new Date(c.created_at.endsWith("Z") ? c.created_at : c.created_at + "Z").toLocaleString("id-ID", { timeZone: "Asia/Jakarta", timeZoneName: "short" })}</td>
                <td>
                  <div className="actions-cell">
                    <button onClick={() => { setEditingCompany({ id: c.id, name: c.name }); setActionError(null); }}>
                      Edit
                    </button>
                    <button className="danger" onClick={() => handleDelete(c.id, c.name)}>
                      Delete
                    </button>
                    <button className="secondary" onClick={() => handleViewLogs(c)}>
                      Log
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {companies.length === 0 && (
              <tr>
                <td colSpan={3} className="empty-row">No companies found</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {editingCompany && (
        <div className="modal-overlay" onClick={() => !saving && setEditingCompany(null)}>
          <div className="modal" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Edit Company</h2>
              <button className="secondary" onClick={() => setEditingCompany(null)} disabled={saving}>Close</button>
            </div>
            <form onSubmit={handleUpdate}>
              <div className="form-row">
                <label>Company Name</label>
                <input
                  value={editingCompany.name}
                  onChange={(e) => setEditingCompany({ ...editingCompany, name: e.target.value })}
                  required
                />
              </div>
              {editError && <div className="form-error">{editError}</div>}
              <div className="form-actions">
                <button type="submit" disabled={saving}>{saving ? "Saving..." : "Save"}</button>
                <button type="button" className="secondary" onClick={() => setEditingCompany(null)} disabled={saving}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {viewingLogsFor && (
        <SystemLogViewer 
          entityName={viewingLogsFor.name} 
          logs={logs} 
          loading={loadingLogs} 
          onClose={() => setViewingLogsFor(null)} 
        />
      )}
    </div>
  );
}
