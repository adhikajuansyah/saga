import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { createDivision, deleteDivision, listCompanies, listDivisions, updateDivision } from "../api/organizations";
import { getSystemLogs, type SystemLog } from "../api/logs";
import { extractErrorMessage } from "../api/errors";
import type { Company, Division } from "../types";
import { useAuth } from "../context/AuthContext";
import AdminPageHeader, { AdminIcon } from "../components/AdminPageHeader";
import SystemLogViewer from "../components/SystemLogViewer";

export default function DivisionsPage() {
  const { user } = useAuth();
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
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

  const load = useCallback(async () => {
    setLoading(true);
    setActionError(null);
    try {
      const [divisionPage, companyPage] = await Promise.all([
        listDivisions(page, 20, debouncedSearch), 
        listCompanies(1, 1000)
      ]);
      setDivisions(divisionPage.items);
      setTotal(divisionPage.total);
      setCompanies(companyPage.items);
      if (user?.role === "company_admin" && user.company_id) setCompanyId(user.company_id);
      else if (companyPage.items.length > 0) setCompanyId((current) => current || companyPage.items[0].id);
    } catch (loadError) {
      setActionError(extractErrorMessage(loadError, "Failed to load divisions"));
    } finally {
      setLoading(false);
    }
  }, [user, page, debouncedSearch]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => { setPage(1); }, [debouncedSearch]);

  useEffect(() => { load(); }, [load]);

  const companyNameById = useMemo(() => new Map(companies.map((company) => [company.id, company.name])), [companies]);
  const filteredDivisions = divisions; // Handled by server

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    if (!companyId) return;
    setError(null);
    setSaving(true);
    try {
      await createDivision({ name: name.trim(), company_id: Number(companyId) });
      setName("");
      setShowForm(false);
      await load();
    } catch (createError) {
      setError(extractErrorMessage(createError, "Failed to create division"));
    } finally {
      setSaving(false);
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
      await load();
    } catch (updateError) {
      setEditError(extractErrorMessage(updateError, "Failed to update division"));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number, divisionName: string) {
    if (!window.confirm(`Delete division “${divisionName}”? This also deletes its mapping workspaces and users.`)) return;
    setActionError(null);
    try {
      await deleteDivision(id);
      await load();
    } catch (deleteError) {
      setActionError(extractErrorMessage(deleteError, "Failed to delete division"));
    }
  }

  async function handleViewLogs(division: Division) {
    setViewingLogsFor(division);
    setLoadingLogs(true);
    setLogs([]);
    try {
      setLogs(await getSystemLogs("division", division.id));
    } finally {
      setLoadingLogs(false);
    }
  }

  if (loading) return <div className="page records-loading"><span className="loading-ring" />Loading divisions...</div>;

  return (
    <div className="page admin-page">
      <AdminPageHeader icon="divisions" eyebrow="Organization structure" title="Divisions" description="Organize teams within each company and control the scope of users and mapping workspaces." count={divisions.length} countLabel="Divisions" actionLabel="New division" actionActive={showForm} onAction={() => { setShowForm((visible) => !visible); setError(null); }} />

      {showForm && (
        <section className="admin-form-panel">
          <div className="admin-form-heading"><div><span>New organizational unit</span><h2>Create division</h2></div><p>Assign the division to its owning company.</p></div>
          <form className="admin-create-form" onSubmit={handleCreate}>
            {user?.role === "superuser" && <div className="form-row"><label htmlFor="division-company">Company</label><select id="division-company" value={companyId} onChange={(event) => setCompanyId(Number(event.target.value))} required>{companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}</select></div>}
            <div className="form-row"><label htmlFor="division-name">Division name</label><input id="division-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Example: Data & Analytics" required /></div>
            {error && <div className="form-error">{error}</div>}
            <div className="form-actions"><button type="submit" disabled={saving}>{saving ? "Creating..." : "Create division"}</button><button type="button" className="secondary" onClick={() => setShowForm(false)} disabled={saving}>Cancel</button></div>
          </form>
        </section>
      )}

      {actionError && <div className="records-inline-error" role="alert"><span>{actionError}</span><button type="button" onClick={load}>Try again</button></div>}

      <section className="admin-table-card">
        <header className="admin-table-toolbar"><div><p>Organization directory</p><h2>Division list</h2></div><label className="admin-search"><AdminIcon name="search" /><input type="search" aria-label="Search divisions" placeholder="Search division or company..." value={search} onChange={(event) => setSearch(event.target.value)} /></label></header>
        <div className="table-responsive admin-table-scroll">
          <table className="admin-table">
            <thead><tr><th>Division</th><th>Company</th><th>Created</th><th>Actions</th></tr></thead>
            <tbody>
              {filteredDivisions.map((division) => (
                <tr key={division.id}>
                  <td><div className="admin-entity"><span>{division.name.charAt(0).toUpperCase()}</span><div><strong>{division.name}</strong><small>Division #{division.id}</small></div></div></td>
                  <td><span className="admin-relation-chip">{companyNameById.get(division.company_id) || "Unknown company"}</span></td>
                  <td>{new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(division.created_at))}</td>
                  <td><div className="admin-row-actions">
                    <button type="button" onClick={() => { setEditingDivision({ id: division.id, name: division.name }); setEditError(null); }} title="Edit division"><AdminIcon name="edit" /></button>
                    <button type="button" onClick={() => handleViewLogs(division)} title="View audit trail"><AdminIcon name="history" /></button>
                    <button type="button" className="danger" onClick={() => handleDelete(division.id, division.name)} title="Delete division"><AdminIcon name="delete" /></button>
                  </div></td>
                </tr>
              ))}
              {filteredDivisions.length === 0 && <tr><td colSpan={4} className="admin-empty"><strong>{search ? "No matching divisions" : "No divisions yet"}</strong><span>{search ? "Try another search keyword." : "Create the first division to organize users and workspaces."}</span></td></tr>}
            </tbody>
          </table>
        </div>
        <footer className="records-pagination">
          <span>Showing <strong>{total === 0 ? 0 : (page - 1) * 20 + 1}–{Math.min(page * 20, total)}</strong> of <strong>{total}</strong></span>
          <div>
            <button type="button" className="pagination-button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)} aria-label="Previous page">←</button>
            <span>Page <strong>{page}</strong> of {Math.max(1, Math.ceil(total / 20))}</span>
            <button type="button" className="pagination-button" disabled={page >= Math.max(1, Math.ceil(total / 20))} onClick={() => setPage((current) => current + 1)} aria-label="Next page">→</button>
          </div>
        </footer>
      </section>

      {editingDivision && (
        <div className="modal-overlay" onClick={() => !saving && setEditingDivision(null)}>
          <div className="modal admin-edit-modal" role="dialog" aria-modal="true" aria-labelledby="edit-division-title" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header"><div><span className="modal-kicker">Division #{editingDivision.id}</span><h2 id="edit-division-title">Edit division</h2></div><button className="secondary" type="button" onClick={() => setEditingDivision(null)} disabled={saving}>Close</button></div>
            <form onSubmit={handleUpdate}><div className="form-row"><label htmlFor="edit-division-name">Division name</label><input id="edit-division-name" value={editingDivision.name} onChange={(event) => setEditingDivision({ ...editingDivision, name: event.target.value })} required /></div>{editError && <div className="form-error">{editError}</div>}<div className="form-actions"><button type="submit" disabled={saving}>{saving ? "Saving..." : "Save changes"}</button><button type="button" className="secondary" onClick={() => setEditingDivision(null)} disabled={saving}>Cancel</button></div></form>
          </div>
        </div>
      )}

      {viewingLogsFor && <SystemLogViewer entityName={viewingLogsFor.name} logs={logs} loading={loadingLogs} onClose={() => setViewingLogsFor(null)} />}
    </div>
  );
}
