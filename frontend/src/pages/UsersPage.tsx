import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { createUser, deleteUser, listUsers, updateUser } from "../api/users";
import { listCompanies, listDivisions } from "../api/organizations";
import { getSystemLogs, type SystemLog } from "../api/logs";
import { extractErrorMessage } from "../api/errors";
import { useAuth } from "../context/AuthContext";
import type { Company, Division, User, UserRole } from "../types";
import AdminPageHeader, { AdminIcon } from "../components/AdminPageHeader";
import SystemLogViewer from "../components/SystemLogViewer";

const ROLES: UserRole[] = ["superuser", "company_admin", "division_admin", "member"];
const roleLabel = (role: UserRole) => role.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

export default function UsersPage() {
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [selectedRoleFilter, setSelectedRoleFilter] = useState<UserRole>("superuser");
  const [viewingLogsFor, setViewingLogsFor] = useState<User | null>(null);
  const [logs, setLogs] = useState<SystemLog[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<UserRole>("member");
  const [newCompanyId, setNewCompanyId] = useState<number | "">("");
  const [newDivisionId, setNewDivisionId] = useState<number | "">("");
  const [createError, setCreateError] = useState<string | null>(null);
  const [editingUser, setEditingUser] = useState<{ id: number; username: string; role: UserRole; password: string; company_id: number | ""; division_id: number | "" } | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (currentUser?.role === "company_admin") setSelectedRoleFilter("company_admin");
    else if (currentUser?.role === "division_admin") setSelectedRoleFilter("division_admin");
  }, [currentUser]);

  const load = useCallback(async () => {
    setLoading(true);
    setActionError(null);
    try {
      const [userPage, companyPage, divisionPage] = await Promise.all([
        listUsers(page, 20, debouncedSearch, selectedRoleFilter),
        listCompanies(1, 1000), 
        listDivisions(1, 1000)
      ]);
      setUsers(userPage.items);
      setTotal(userPage.total);
      setCompanies(companyPage.items);
      setDivisions(divisionPage.items);
    } catch (loadError) {
      setActionError(extractErrorMessage(loadError, "Failed to load users"));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, selectedRoleFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => { setPage(1); }, [debouncedSearch, selectedRoleFilter]);

  useEffect(() => { load(); }, [load]);

  const allowedRoles = useMemo(() => ROLES.filter((role) => {
    if (currentUser?.role === "superuser") return role !== "superuser";
    if (currentUser?.role === "company_admin") return role === "division_admin" || role === "member";
    if (currentUser?.role === "division_admin") return role === "member";
    return false;
  }), [currentUser?.role]);

  const canEditUser = useCallback((user: User) => {
    if (user.id === currentUser?.id) return false;
    if (currentUser?.role === "superuser") return true;
    if (currentUser?.role === "company_admin") return !["superuser", "company_admin"].includes(user.role);
    if (currentUser?.role === "division_admin") return user.role === "member" && user.division_id === currentUser.division_id;
    return false;
  }, [currentUser]);

  const viewableRoles = useMemo(() => ROLES.filter((role) => {
    if (currentUser?.role === "superuser") return true;
    if (currentUser?.role === "company_admin") return role !== "superuser";
    if (currentUser?.role === "division_admin") return role === "division_admin" || role === "member";
    return false;
  }), [currentUser?.role]);

  const companyNameById = useMemo(() => new Map(companies.map((company) => [company.id, company.name])), [companies]);
  const divisionNameById = useMemo(() => new Map(divisions.map((division) => [division.id, division.name])), [divisions]);
  const availableDivisions = divisions.filter((division) => newCompanyId ? division.company_id === Number(newCompanyId) : currentUser?.role === "company_admin" ? division.company_id === currentUser.company_id : true);
  const filteredUsers = users; // Data is already filtered by backend
  const showCompanyColumn = ["company_admin", "division_admin", "member"].includes(selectedRoleFilter);
  const showDivisionColumn = ["division_admin", "member"].includes(selectedRoleFilter);
  const showActionsColumn = filteredUsers.some(canEditUser);
  const columnCount = 2 + Number(showCompanyColumn) + Number(showDivisionColumn) + Number(showActionsColumn);

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    setCreateError(null);
    setSaving(true);
    try {
      await createUser({ username: newUsername.trim(), password: newPassword, role: newRole, company_id: newCompanyId ? Number(newCompanyId) : undefined, division_id: newDivisionId ? Number(newDivisionId) : undefined });
      setNewUsername(""); setNewPassword(""); setNewRole("member"); setNewCompanyId(""); setNewDivisionId(""); setShowCreate(false);
      await load();
    } catch (createFailure) {
      setCreateError(extractErrorMessage(createFailure, "Failed to create user"));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(userId: number, username: string) {
    if (!window.confirm(`Delete user “${username}”? This cannot be undone.`)) return;
    setActionError(null);
    try { await deleteUser(userId); await load(); }
    catch (deleteError) { setActionError(extractErrorMessage(deleteError, "Failed to delete user")); }
  }

  async function handleViewLogs(user: User) {
    setViewingLogsFor(user); setLoadingLogs(true); setLogs([]);
    try { setLogs(await getSystemLogs("user", user.id)); }
    finally { setLoadingLogs(false); }
  }

  async function handleEditSave(event: FormEvent) {
    event.preventDefault();
    if (!editingUser) return;
    setEditError(null); setSaving(true);
    try {
      await updateUser(editingUser.id, { username: editingUser.username.trim(), role: editingUser.role, password: editingUser.password.trim() || undefined, company_id: editingUser.company_id ? Number(editingUser.company_id) : undefined, division_id: editingUser.division_id ? Number(editingUser.division_id) : undefined });
      setEditingUser(null); await load();
    } catch (updateError) { setEditError(extractErrorMessage(updateError, "Failed to update user")); }
    finally { setSaving(false); }
  }

  if (loading || !currentUser) return <div className="page records-loading"><span className="loading-ring" />Loading users...</div>;

  return (
    <div className="page admin-page users-admin-page">
      <AdminPageHeader icon="users" eyebrow="Access management" title="Users" description="Manage accounts, organizational scope, and role-based access across Saga." count={users.length} countLabel="User accounts" actionLabel="New user" actionActive={showCreate} onAction={() => { 
        const opening = !showCreate;
        setShowCreate(opening); 
        if (opening) {
          if (allowedRoles.includes(selectedRoleFilter)) {
            setNewRole(selectedRoleFilter);
          } else if (allowedRoles.length > 0) {
            setNewRole(allowedRoles[0]);
          }
        }
        setCreateError(null); 
      }} />

      {showCreate && (
        <section className="admin-form-panel">
          <div className="admin-form-heading"><div><span>New account</span><h2>Create user</h2></div><p>Assign the correct role and organization scope for this account.</p></div>
          <form className="admin-create-form user-create-form" onSubmit={handleCreate}>
            <div className="form-row"><label htmlFor="new-username">Username or email</label><input id="new-username" value={newUsername} onChange={(event) => setNewUsername(event.target.value)} placeholder="name@saga.com" required /></div>
            <div className="form-row"><label htmlFor="new-password">Temporary password</label><input id="new-password" type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} placeholder="Set an initial password" required /></div>
            <div className="form-row"><label htmlFor="new-role">Role</label><select id="new-role" value={newRole} onChange={(event) => { setNewRole(event.target.value as UserRole); setNewCompanyId(""); setNewDivisionId(""); }}>{allowedRoles.map((role) => <option key={role} value={role}>{roleLabel(role)}</option>)}</select></div>
            {currentUser.role === "superuser" && ["company_admin", "division_admin", "member"].includes(newRole) && <div className="form-row"><label htmlFor="new-company">Company</label><select id="new-company" value={newCompanyId} onChange={(event) => { if (event.target.value === "__ADD_COMPANY__") { navigate("/admin/companies"); return; } setNewCompanyId(event.target.value ? Number(event.target.value) : ""); setNewDivisionId(""); }} required><option value="">Select company</option><option value="__ADD_COMPANY__" style={{ backgroundColor: "#4f776e", color: "white", fontWeight: "bold" }}>+ Add new company</option>{companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}</select></div>}
            {["superuser", "company_admin", "division_admin"].includes(currentUser.role) && ["division_admin", "member"].includes(newRole) && <div className="form-row"><label htmlFor="new-division">Division</label><select id="new-division" value={newDivisionId} onChange={(event) => { if (event.target.value === "__ADD_DIVISION__") { navigate("/admin/divisions"); return; } setNewDivisionId(event.target.value ? Number(event.target.value) : ""); }} required><option value="">Select division</option><option value="__ADD_DIVISION__" style={{ backgroundColor: "#4f776e", color: "white", fontWeight: "bold" }}>+ Add new division</option>{availableDivisions.map((division) => <option key={division.id} value={division.id}>{division.name}</option>)}</select></div>}
            {createError && <div className="form-error">{createError}</div>}
            <div className="form-actions"><button type="submit" disabled={saving}>{saving ? "Creating..." : "Create user"}</button><button type="button" className="secondary" onClick={() => setShowCreate(false)} disabled={saving}>Cancel</button></div>
          </form>
        </section>
      )}

      {actionError && <div className="records-inline-error" role="alert"><span>{actionError}</span><button type="button" onClick={load}>Try again</button></div>}

      <section className="admin-table-card">
        <header className="admin-table-toolbar users-toolbar">
          <div><p>Account directory</p><h2>User list</h2></div>
          <label className="admin-search"><AdminIcon name="search" /><input type="search" aria-label="Search users" placeholder="Search users..." value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        </header>
        <div className="admin-role-tabs" role="tablist" aria-label="Filter users by role">
          {viewableRoles.map((role) => <button type="button" role="tab" aria-selected={selectedRoleFilter === role} className={selectedRoleFilter === role ? "active" : ""} key={role} onClick={() => setSelectedRoleFilter(role)}><span>{roleLabel(role)}</span><strong>{users.filter((user) => user.role === role).length}</strong></button>)}
        </div>
        <div className="table-responsive admin-table-scroll">
          <table className="admin-table">
            <thead><tr><th>User</th><th>Role</th>{showCompanyColumn && <th>Company</th>}{showDivisionColumn && <th>Division</th>}{showActionsColumn && <th>Actions</th>}</tr></thead>
            <tbody>
              {filteredUsers.map((user) => (
                <tr key={user.id}>
                  <td><div className="admin-entity"><span>{user.username.charAt(0).toUpperCase()}</span><div><strong>{user.username}</strong><small>User #{user.id}</small></div></div></td>
                  <td><span className={`role-badge role-${user.role}`}>{roleLabel(user.role)}</span></td>
                  {showCompanyColumn && <td><span className="admin-relation-chip">{companyNameById.get(user.company_id || -1) || "—"}</span></td>}
                  {showDivisionColumn && <td>{divisionNameById.get(user.division_id || -1) || <span className="data-empty">—</span>}</td>}
                  {showActionsColumn && (
                    <td>
                      {canEditUser(user) && (
                        <div className="admin-row-actions">
                          <button type="button" onClick={() => { setEditingUser({ id: user.id, username: user.username, role: user.role, password: "", company_id: user.company_id || "", division_id: user.division_id || "" }); setEditError(null); }} title="Edit user"><AdminIcon name="edit" /></button>
                          <button type="button" onClick={() => handleViewLogs(user)} title="View audit trail"><AdminIcon name="history" /></button>
                          <button type="button" className="danger" onClick={() => handleDelete(user.id, user.username)} title="Delete user"><AdminIcon name="delete" /></button>
                        </div>
                      )}
                    </td>
                  )}
                </tr>
              ))}
              {filteredUsers.length === 0 && <tr><td colSpan={columnCount} className="admin-empty"><strong>{search ? "No matching users" : `No ${roleLabel(selectedRoleFilter)} users`}</strong><span>{search ? "Try another search keyword." : "Create a user or select another role."}</span></td></tr>}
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

      {editingUser && (
        <div className="modal-overlay" onClick={() => !saving && setEditingUser(null)}>
          <div className="modal admin-edit-modal" role="dialog" aria-modal="true" aria-labelledby="edit-user-title" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header"><div><span className="modal-kicker">User #{editingUser.id}</span><h2 id="edit-user-title">Edit user</h2></div><button className="secondary" type="button" onClick={() => setEditingUser(null)} disabled={saving}>Close</button></div>
            <form onSubmit={handleEditSave}>
              <div className="form-row"><label htmlFor="edit-username">Username</label><input id="edit-username" value={editingUser.username} onChange={(event) => setEditingUser({ ...editingUser, username: event.target.value })} required /></div>
              <div className="form-row"><label htmlFor="edit-role">Role</label><select id="edit-role" value={editingUser.role} onChange={(event) => setEditingUser({ ...editingUser, role: event.target.value as UserRole, company_id: "", division_id: "" })}>{Array.from(new Set([editingUser.role, ...allowedRoles])).map((role) => <option key={role} value={role}>{roleLabel(role)}</option>)}</select></div>
              {currentUser.role === "superuser" && ["company_admin", "division_admin", "member"].includes(editingUser.role) && <div className="form-row"><label htmlFor="edit-company">Company</label><select id="edit-company" value={editingUser.company_id} onChange={(event) => { if (event.target.value === "__ADD_COMPANY__") { navigate("/admin/companies"); return; } setEditingUser({ ...editingUser, company_id: event.target.value ? Number(event.target.value) : "", division_id: "" }); }} required><option value="">Select company</option><option value="__ADD_COMPANY__" style={{ backgroundColor: "#4f776e", color: "white", fontWeight: "bold" }}>+ Add new company</option>{companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}</select></div>}
              {(currentUser.role === "superuser" || currentUser.role === "company_admin" || currentUser.role === "division_admin") && ["division_admin", "member"].includes(editingUser.role) && <div className="form-row"><label htmlFor="edit-division">Division</label><select id="edit-division" value={editingUser.division_id} onChange={(event) => { if (event.target.value === "__ADD_DIVISION__") { navigate("/admin/divisions"); return; } setEditingUser({ ...editingUser, division_id: event.target.value ? Number(event.target.value) : "" }); }} required><option value="">Select division</option><option value="__ADD_DIVISION__" style={{ backgroundColor: "#4f776e", color: "white", fontWeight: "bold" }}>+ Add new division</option>{divisions.filter((division) => editingUser.company_id ? division.company_id === Number(editingUser.company_id) : currentUser?.role === "company_admin" || currentUser?.role === "division_admin" ? division.company_id === currentUser.company_id : true).map((division) => <option key={division.id} value={division.id}>{division.name}</option>)}</select></div>}
              <div className="form-row"><label htmlFor="edit-password">New password <small>Optional</small></label><input id="edit-password" type="password" placeholder="Leave blank to keep the current password" value={editingUser.password} onChange={(event) => setEditingUser({ ...editingUser, password: event.target.value })} /></div>
              {editError && <div className="form-error">{editError}</div>}
              <div className="form-actions"><button type="submit" disabled={saving}>{saving ? "Saving..." : "Save changes"}</button><button type="button" className="secondary" onClick={() => setEditingUser(null)} disabled={saving}>Cancel</button></div>
            </form>
          </div>
        </div>
      )}

      {viewingLogsFor && <SystemLogViewer entityName={viewingLogsFor.username} logs={logs} loading={loadingLogs} onClose={() => setViewingLogsFor(null)} />}
    </div>
  );
}
