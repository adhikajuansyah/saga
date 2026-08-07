import { useEffect, useState, type FormEvent } from "react";
import { listDivisions, createDivision, updateDivision, deleteDivision, listCompanies } from "../api/organizations";
import { getSystemLogs, type SystemLog } from "../api/logs";
import { extractErrorMessage } from "../api/errors";
import type { Division, Company } from "../types";
import { useAuth } from "../context/AuthContext";
import SystemLogViewer from "../components/SystemLogViewer";

export default function DivisionsPage() {
  const { user } = useAuth();
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [companyId, setCompanyId] = useState<number | "">("");
  const [error, setError] = useState<string | null>(null);

  const [editingDivision, setEditingDivision] = useState<{ id: number; name: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  const [viewingLogsFor, setViewingLogsFor] = useState<Division | null>(null);
  const [logs, setLogs] = useState<SystemLog[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  function load() {
    setLoading(true);
    Promise.all([listDivisions(), listCompanies()])
      .then(([divs, comps]) => {
        setDivisions(divs);
        setCompanies(comps);
        if (user?.role === "company_admin" && user.company_id) {
          setCompanyId(user.company_id);
        } else if (comps.length > 0) {
          setCompanyId(comps[0].id);
        }
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    if (!companyId) return;
    setError(null);
    try {
      await createDivision({ name, company_id: Number(companyId) });
      setName("");
      setShowForm(false);
      load();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to create division"));
    }
  }

  async function handleUpdate(event: FormEvent) {
    event.preventDefault();
    if (!editingDivision || !editingDivision.name.trim()) return;
    setEditError(null);
    setSaving(true);
    try {
      await updateDivision(editingDivision.id, { name: editingDivision.name.trim() });
      setEditingDivision(null);
      load();
    } catch (err) {
      setEditError(extractErrorMessage(err, "Failed to update division"));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number, divName: string) {
    if (!confirm(`Delete division "${divName}"? This will also delete its business cases and users.`)) return;
    setActionError(null);
    try {
      await deleteDivision(id);
      load();
    } catch (err) {
      setActionError(extractErrorMessage(err, "Failed to delete division"));
    }
  }

  async function handleViewLogs(divItem: Division) {
    setViewingLogsFor(divItem);
    setLoadingLogs(true);
    setLogs([]);
    try {
      const fetchedLogs = await getSystemLogs("division", divItem.id);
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
        <h1>Divisions Management</h1>
        <button onClick={() => setShowForm((v) => !v)}>
          {showForm ? "Cancel" : "New Division"}
        </button>
      </div>

      {showForm && (
        <form className="inline-form" onSubmit={handleCreate}>
          {user?.role === "superuser" && (
            <div className="form-row">
              <label>Company</label>
              <select value={companyId} onChange={(e) => setCompanyId(Number(e.target.value))} required>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          )}
          <div className="form-row">
            <label>Division Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          {error && <div className="form-error">{error}</div>}
          <div className="form-actions">
            <button type="submit">Create</button>
          </div>
        </form>
      )}

      {actionError && <div className="form-error" style={{ marginBottom: 16 }}>{actionError}</div>}

      <div className="table-responsive">
        <table className="dynamic-table">
          <thead>
            <tr>
              <th>Company</th>
              <th>Division Name</th>
              <th>Created At (DD-MM-YYYY)</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {divisions.map((d) => {
              const compName = companies.find(c => c.id === d.company_id)?.name || "Unknown";
              return (
                <tr key={d.id}>
                  <td>{compName}</td>
                  <td>{d.name}</td>
                  <td>{new Date(d.created_at.endsWith("Z") ? d.created_at : d.created_at + "Z").toLocaleString("id-ID", { timeZone: "Asia/Jakarta", timeZoneName: "short" })}</td>
                  <td>
                    <div className="actions-cell">
                      <button onClick={() => { setEditingDivision({ id: d.id, name: d.name }); setActionError(null); }}>
                        Edit
                      </button>
                      <button className="danger" onClick={() => handleDelete(d.id, d.name)}>
                        Delete
                      </button>
                      <button className="secondary" onClick={() => handleViewLogs(d)}>
                        Log
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {divisions.length === 0 && (
              <tr>
                <td colSpan={4} className="empty-row">No divisions found</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {editingDivision && (
        <div className="modal-overlay" onClick={() => !saving && setEditingDivision(null)}>
          <div className="modal" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Edit Division</h2>
              <button className="secondary" onClick={() => setEditingDivision(null)} disabled={saving}>Close</button>
            </div>
            <form onSubmit={handleUpdate}>
              <div className="form-row">
                <label>Division Name</label>
                <input
                  value={editingDivision.name}
                  onChange={(e) => setEditingDivision({ ...editingDivision, name: e.target.value })}
                  required
                />
              </div>
              {editError && <div className="form-error">{editError}</div>}
              <div className="form-actions">
                <button type="submit" disabled={saving}>{saving ? "Saving..." : "Save"}</button>
                <button type="button" className="secondary" onClick={() => setEditingDivision(null)} disabled={saving}>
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
