import { useCallback, useEffect, useState, type FormEvent } from "react";
import { createCompany, deleteCompany, listCompanies, updateCompany } from "../api/organizations";
import { getSystemLogs, type SystemLog } from "../api/logs";
import { extractErrorMessage } from "../api/errors";
import type { Company } from "../types";
import AdminPageHeader, { AdminIcon } from "../components/AdminPageHeader";
import SystemLogViewer from "../components/SystemLogViewer";

export default function CompaniesPage() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [editingCompany, setEditingCompany] = useState<{ id: number; name: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [viewingLogsFor, setViewingLogsFor] = useState<Company | null>(null);
  const [logs, setLogs] = useState<SystemLog[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setActionError(null);
    try {
      const pageData = await listCompanies(page, 20, debouncedSearch);
      setCompanies(pageData.items);
      setTotal(pageData.total);
    } catch (loadError) {
      setActionError(extractErrorMessage(loadError, "Failed to load companies"));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => { setPage(1); }, [debouncedSearch]);

  useEffect(() => { load(); }, [load]);

  const filteredCompanies = companies; // Handled by server

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await createCompany({ name: name.trim() });
      setName("");
      setShowForm(false);
      await load();
    } catch (createError) {
      setError(extractErrorMessage(createError, "Failed to create company"));
    } finally {
      setSaving(false);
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
      await load();
    } catch (updateError) {
      setEditError(extractErrorMessage(updateError, "Failed to update company"));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number, companyName: string) {
    if (!window.confirm(`Delete company “${companyName}”? This also deletes its divisions, mapping workspaces, and users.`)) return;
    setActionError(null);
    try {
      await deleteCompany(id);
      await load();
    } catch (deleteError) {
      setActionError(extractErrorMessage(deleteError, "Failed to delete company"));
    }
  }

  async function handleViewLogs(company: Company) {
    setViewingLogsFor(company);
    setLoadingLogs(true);
    setLogs([]);
    try {
      setLogs(await getSystemLogs("company", company.id));
    } finally {
      setLoadingLogs(false);
    }
  }

  if (loading) return <div className="page records-loading"><span className="loading-ring" />Loading companies...</div>;

  return (
    <div className="page admin-page">
      <AdminPageHeader icon="companies" eyebrow="Organization structure" title="Companies" description="Manage the top-level organizations that own divisions, users, and mapping workspaces." count={companies.length} countLabel="Companies" actionLabel="New company" actionActive={showForm} onAction={() => { setShowForm((visible) => !visible); setError(null); }} />

      {showForm && (
        <section className="admin-form-panel">
          <div className="admin-form-heading"><div><span>New organization</span><h2>Create company</h2></div><p>Add a company before assigning divisions and users.</p></div>
          <form className="admin-create-form compact" onSubmit={handleCreate}>
            <div className="form-row"><label htmlFor="company-name">Company name</label><input id="company-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Example: Saga HQ" required /></div>
            {error && <div className="form-error">{error}</div>}
            <div className="form-actions"><button type="submit" disabled={saving}>{saving ? "Creating..." : "Create company"}</button><button type="button" className="secondary" onClick={() => setShowForm(false)} disabled={saving}>Cancel</button></div>
          </form>
        </section>
      )}

      {actionError && <div className="records-inline-error" role="alert"><span>{actionError}</span><button type="button" onClick={load}>Try again</button></div>}

      <section className="admin-table-card">
        <header className="admin-table-toolbar">
          <div><p>Organization directory</p><h2>Company list</h2></div>
          <label className="admin-search"><AdminIcon name="search" /><input type="search" aria-label="Search companies" placeholder="Search companies..." value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        </header>
        <div className="table-responsive admin-table-scroll">
          <table className="admin-table">
            <thead><tr><th>Company</th><th>Created</th><th>Actions</th></tr></thead>
            <tbody>
              {filteredCompanies.map((company) => (
                <tr key={company.id}>
                  <td><div className="admin-entity"><span>{company.name.charAt(0).toUpperCase()}</span><div><strong>{company.name}</strong><small>Company #{company.id}</small></div></div></td>
                  <td>{new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(company.created_at))}</td>
                  <td><div className="admin-row-actions">
                    <button type="button" onClick={() => { setEditingCompany({ id: company.id, name: company.name }); setEditError(null); }} title="Edit company"><AdminIcon name="edit" /></button>
                    <button type="button" onClick={() => handleViewLogs(company)} title="View audit trail"><AdminIcon name="history" /></button>
                    <button type="button" className="danger" onClick={() => handleDelete(company.id, company.name)} title="Delete company"><AdminIcon name="delete" /></button>
                  </div></td>
                </tr>
              ))}
              {filteredCompanies.length === 0 && <tr><td colSpan={3} className="admin-empty"><strong>{search ? "No matching companies" : "No companies yet"}</strong><span>{search ? "Try another search keyword." : "Create the first company to build the organization structure."}</span></td></tr>}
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

      {editingCompany && (
        <div className="modal-overlay" onClick={() => !saving && setEditingCompany(null)}>
          <div className="modal admin-edit-modal" role="dialog" aria-modal="true" aria-labelledby="edit-company-title" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header"><div><span className="modal-kicker">Company #{editingCompany.id}</span><h2 id="edit-company-title">Edit company</h2></div><button className="secondary" type="button" onClick={() => setEditingCompany(null)} disabled={saving}>Close</button></div>
            <form onSubmit={handleUpdate}><div className="form-row"><label htmlFor="edit-company-name">Company name</label><input id="edit-company-name" value={editingCompany.name} onChange={(event) => setEditingCompany({ ...editingCompany, name: event.target.value })} required /></div>{editError && <div className="form-error">{editError}</div>}<div className="form-actions"><button type="submit" disabled={saving}>{saving ? "Saving..." : "Save changes"}</button><button type="button" className="secondary" onClick={() => setEditingCompany(null)} disabled={saving}>Cancel</button></div></form>
          </div>
        </div>
      )}

      {viewingLogsFor && <SystemLogViewer entityName={viewingLogsFor.name} logs={logs} loading={loadingLogs} onClose={() => setViewingLogsFor(null)} />}
    </div>
  );
}
