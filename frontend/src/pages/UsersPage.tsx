import { useEffect, useState, type FormEvent } from "react";
import { extractErrorMessage } from "../api/errors";
import {
  createUser,
  deleteUser,
  listUsers,
  updateUser,
} from "../api/users";
import { listCompanies, listDivisions } from "../api/organizations";
import { getSystemLogs, type SystemLog } from "../api/logs";
import { useAuth } from "../context/AuthContext";
import type { User, UserRole, Company, Division } from "../types";
import SystemLogViewer from "../components/SystemLogViewer";

const ROLES: UserRole[] = ["superuser", "company_admin", "division_admin", "member"];

export default function UsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [selectedRoleFilter, setSelectedRoleFilter] = useState<UserRole>("superuser");
  
  // Update default filter when user loads
  useEffect(() => {
    if (currentUser) {
      if (currentUser.role === "company_admin") setSelectedRoleFilter("company_admin");
      else if (currentUser.role === "division_admin") setSelectedRoleFilter("division_admin");
    }
  }, [currentUser]);
  // Log Viewer
  const [viewingLogsFor, setViewingLogsFor] = useState<User | null>(null);
  const [logs, setLogs] = useState<SystemLog[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  // Create form state
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<UserRole>("member");
  const [newCompanyId, setNewCompanyId] = useState<number | "">("");
  const [newDivisionId, setNewDivisionId] = useState<number | "">("");
  const [createError, setCreateError] = useState<string | null>(null);

  // Edit user state
  const [editingUser, setEditingUser] = useState<{ id: number; username: string; role: UserRole; password: string; company_id: number | ""; division_id: number | "" } | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    const [us, comps, divs] = await Promise.all([
      listUsers(),
      listCompanies(),
      listDivisions()
    ]);
    setUsers(us);
    setCompanies(comps);
    setDivisions(divs);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setCreateError(null);
    try {
      await createUser({ 
        username: newUsername, 
        password: newPassword, 
        role: newRole,
        company_id: newCompanyId ? Number(newCompanyId) : undefined,
        division_id: newDivisionId ? Number(newDivisionId) : undefined
      });
      setNewUsername("");
      setNewPassword("");
      setNewRole("member");
      setNewCompanyId("");
      setNewDivisionId("");
      setShowCreate(false);
      await load();
    } catch (err) {
      setCreateError(extractErrorMessage(err, "Failed to create user"));
    }
  }

  async function handleDelete(userId: number, username: string) {
    if (!confirm(`Delete user "${username}"? This cannot be undone.`)) return;
    setActionError(null);
    try {
      await deleteUser(userId);
      await load();
    } catch (err) {
      setActionError(extractErrorMessage(err, "Failed to delete user"));
    }
  }

  async function handleViewLogs(userItem: User) {
    setViewingLogsFor(userItem);
    setLoadingLogs(true);
    setLogs([]);
    try {
      const fetchedLogs = await getSystemLogs("user", userItem.id);
      setLogs(fetchedLogs);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingLogs(false);
    }
  }

  async function handleEditSave(event: FormEvent) {
    event.preventDefault();
    if (!editingUser) return;
    setEditError(null);
    setSaving(true);
    try {
      await updateUser(editingUser.id, {
        username: editingUser.username.trim(),
        role: editingUser.role,
        password: editingUser.password.trim() || undefined,
        // Optional company/division updates can go here if the backend supports it,
        // but typically roles are what get updated.
      });
      setEditingUser(null);
      await load();
    } catch (err) {
      setEditError(extractErrorMessage(err, "Failed to update user"));
    } finally {
      setSaving(false);
    }
  }

  if (loading || !currentUser) return <div className="page">Loading...</div>;

  // Compute allowed roles for creation
  const allowedRoles = ROLES.filter(r => {
    if (currentUser.role === "superuser") return r !== "superuser";
    if (currentUser.role === "company_admin") return r === "division_admin" || r === "member";
    if (currentUser.role === "division_admin") return r === "member";
    return false;
  });

  // Compute roles allowed in the filter dropdown
  const viewableRoles = ROLES.filter(r => {
    if (currentUser.role === "superuser") return true;
    if (currentUser.role === "company_admin") return r !== "superuser";
    if (currentUser.role === "division_admin") return r !== "superuser" && r !== "company_admin";
    return false;
  });

  const availableDivisions = divisions.filter(d => 
    newCompanyId ? d.company_id === Number(newCompanyId) : 
    currentUser.role === "company_admin" ? d.company_id === currentUser.company_id : true
  );

  const filteredUsers = users.filter((u) => u.role === selectedRoleFilter);

  return (
    <div className="page">
      <div className="page-header">
        <h1>User Management</h1>
        <button onClick={() => { setShowCreate((v) => !v); setCreateError(null); }}>
          {showCreate ? "Cancel" : "New User"}
        </button>
      </div>

      <div style={{ marginBottom: 16 }}>
        <label style={{ marginRight: 8, fontWeight: "bold" }}>Filter Role: </label>
        <select value={selectedRoleFilter} onChange={(e) => setSelectedRoleFilter(e.target.value as UserRole)} style={{ padding: "4px 8px" }}>
          {viewableRoles.map(role => {
            const count = users.filter(u => u.role === role).length;
            return (
              <option key={role} value={role}>
                {role.replace("_", " ").toUpperCase()} ({count})
              </option>
            );
          })}
        </select>
      </div>

      {showCreate && (
        <form className="inline-form" onSubmit={handleCreate}>
          <div className="form-row">
            <label>Username</label>
            <input value={newUsername} onChange={(e) => setNewUsername(e.target.value)} required />
          </div>
          <div className="form-row">
            <label>Password</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </div>
          <div className="form-row">
            <label>Role</label>
            <select value={newRole} onChange={(e) => {
              setNewRole(e.target.value as UserRole);
              setNewCompanyId("");
              setNewDivisionId("");
            }}>
              {allowedRoles.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          {currentUser.role === "superuser" && ["company_admin", "division_admin", "member"].includes(newRole) && (
            <div className="form-row">
              <label>Company</label>
              <select value={newCompanyId} onChange={(e) => { setNewCompanyId(e.target.value ? Number(e.target.value) : ""); setNewDivisionId(""); }} required>
                <option value="">-- Select Company --</option>
                {companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          )}
          {(currentUser.role === "superuser" || currentUser.role === "company_admin") && ["division_admin", "member"].includes(newRole) && (
            <div className="form-row">
              <label>Division</label>
              <select value={newDivisionId} onChange={(e) => setNewDivisionId(e.target.value ? Number(e.target.value) : "")} required>
                <option value="">-- Select Division --</option>
                {availableDivisions.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
          )}
          {createError && <div className="form-error">{createError}</div>}
          <div className="form-actions">
            <button type="submit">Create User</button>
          </div>
        </form>
      )}

      {actionError && <div className="form-error" style={{ marginBottom: 12 }}>{actionError}</div>}

      <div className="table-responsive">
        <table className="dynamic-table">
          <thead>
            <tr>
              <th>Username</th>
              <th>Role</th>
              {(selectedRoleFilter === "company_admin" || selectedRoleFilter === "division_admin" || selectedRoleFilter === "member") && <th>Company</th>}
              {(selectedRoleFilter === "division_admin" || selectedRoleFilter === "member") && <th>Division</th>}
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredUsers.length === 0 && (
              <tr>
                <td colSpan={3} className="empty-row">No users found for this role</td>
              </tr>
            )}
            {filteredUsers.map((user) => (
              <tr key={user.id}>
                <td>{user.username}</td>
                <td>
                  <span className={`role-badge role-${user.role}`}>{user.role.replace("_", " ")}</span>
                </td>
                {(selectedRoleFilter === "company_admin" || selectedRoleFilter === "division_admin" || selectedRoleFilter === "member") && (
                  <td>{companies.find(c => c.id === user.company_id)?.name || "-"}</td>
                )}
                {(selectedRoleFilter === "division_admin" || selectedRoleFilter === "member") && (
                  <td>{divisions.find(d => d.id === user.division_id)?.name || "-"}</td>
                )}
                <td>
                  <div className="actions-cell">
                    <button
                      onClick={() => {
                        setEditingUser({ 
                          id: user.id, username: user.username, role: user.role, password: "", 
                          company_id: user.company_id || "", division_id: user.division_id || "" 
                        });
                        setEditError(null);
                      }}
                    >
                      Edit
                    </button>
                    <button className="danger" onClick={() => handleDelete(user.id, user.username)}>
                      Delete
                    </button>
                    {user.role !== "superuser" && (
                      <button className="secondary" onClick={() => handleViewLogs(user)}>
                        Log
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editingUser && (
        <div className="modal-overlay" onClick={() => !saving && setEditingUser(null)}>
          <div className="modal" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Edit User</h2>
              <button className="secondary" onClick={() => setEditingUser(null)} disabled={saving}>Close</button>
            </div>
            <form onSubmit={handleEditSave}>
              <div className="form-row">
                <label>Username</label>
                <input
                  value={editingUser.username}
                  onChange={(e) => setEditingUser({ ...editingUser, username: e.target.value })}
                  required
                />
              </div>
              <div className="form-row">
                <label>Role</label>
                <select
                  value={editingUser.role}
                  onChange={(e) => setEditingUser({ ...editingUser, role: e.target.value as UserRole })}
                >
                  {allowedRoles.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <div className="form-row">
                <label>New Password</label>
                <input
                  type="password"
                  placeholder="Leave blank to keep current password"
                  value={editingUser.password}
                  onChange={(e) => setEditingUser({ ...editingUser, password: e.target.value })}
                />
              </div>
              {editError && <div className="form-error">{editError}</div>}
              <div className="form-actions">
                <button type="submit" disabled={saving}>{saving ? "Saving..." : "Save"}</button>
                <button type="button" className="secondary" onClick={() => setEditingUser(null)} disabled={saving}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {viewingLogsFor && (
        <SystemLogViewer 
          entityName={viewingLogsFor.username} 
          logs={logs} 
          loading={loadingLogs} 
          onClose={() => setViewingLogsFor(null)} 
        />
      )}
    </div>
  );
}
