import { useEffect, useState, type FormEvent } from "react";
import { listBusinessCases } from "../api/businessCases";
import { extractErrorMessage } from "../api/errors";
import {
  createUser,
  deleteUser,
  getUserPermissions,
  grantPermission,
  listUsers,
  revokePermission,
  updateUser,
} from "../api/users";
import type { BusinessCase, User, UserRole } from "../types";

const ROLES: UserRole[] = ["admin", "editor", "viewer"];

interface PermissionSet {
  [userId: number]: Set<number>;
}

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [businessCases, setBusinessCases] = useState<BusinessCase[]>([]);
  const [permissions, setPermissions] = useState<PermissionSet>({});
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [expandedUser, setExpandedUser] = useState<number | null>(null);

  // Create form state
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<UserRole>("viewer");
  const [createError, setCreateError] = useState<string | null>(null);

  // Edit role state
  const [editingRole, setEditingRole] = useState<{ userId: number; role: UserRole } | null>(null);

  // Reset password state
  const [resetPassword, setResetPassword] = useState<{ userId: number; value: string } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    const [us, bcs] = await Promise.all([listUsers(), listBusinessCases()]);
    setUsers(us);
    setBusinessCases(bcs);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function loadPermissions(userId: number) {
    const perms = await getUserPermissions(userId);
    setPermissions((prev) => ({
      ...prev,
      [userId]: new Set(perms.map((p) => p.business_case_id)),
    }));
  }

  async function toggleExpand(userId: number) {
    if (expandedUser === userId) {
      setExpandedUser(null);
      return;
    }
    setExpandedUser(userId);
    setActionError(null);
    await loadPermissions(userId);
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setCreateError(null);
    try {
      await createUser({ username: newUsername, password: newPassword, role: newRole });
      setNewUsername("");
      setNewPassword("");
      setNewRole("viewer");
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
      if (expandedUser === userId) setExpandedUser(null);
    } catch (err) {
      setActionError(extractErrorMessage(err, "Failed to delete user"));
    }
  }

  async function handleRoleChange(userId: number) {
    if (!editingRole || editingRole.userId !== userId) return;
    setActionError(null);
    try {
      await updateUser(userId, { role: editingRole.role });
      setEditingRole(null);
      await load();
    } catch (err) {
      setActionError(extractErrorMessage(err, "Failed to update role"));
    }
  }

  async function handlePasswordReset(userId: number) {
    if (!resetPassword || resetPassword.userId !== userId || !resetPassword.value.trim()) return;
    setActionError(null);
    try {
      await updateUser(userId, { password: resetPassword.value });
      setResetPassword(null);
    } catch (err) {
      setActionError(extractErrorMessage(err, "Failed to reset password"));
    }
  }

  async function handleTogglePermission(userId: number, bcId: number) {
    setActionError(null);
    const userPerms = permissions[userId] ?? new Set<number>();
    try {
      if (userPerms.has(bcId)) {
        await revokePermission(userId, bcId);
      } else {
        await grantPermission(userId, bcId);
      }
      await loadPermissions(userId);
    } catch (err) {
      setActionError(extractErrorMessage(err, "Failed to update permission"));
    }
  }

  if (loading) return <div className="page">Loading...</div>;

  return (
    <div className="page">
      <div className="page-header">
        <h1>User Management</h1>
        <button onClick={() => { setShowCreate((v) => !v); setCreateError(null); }}>
          {showCreate ? "Cancel" : "New User"}
        </button>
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
            <select value={newRole} onChange={(e) => setNewRole(e.target.value as UserRole)}>
              {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          {createError && <div className="form-error">{createError}</div>}
          <div className="form-actions">
            <button type="submit">Create User</button>
          </div>
        </form>
      )}

      {actionError && <div className="form-error" style={{ marginBottom: 12 }}>{actionError}</div>}

      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Username</th>
            <th>Role</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <>
              <tr key={user.id}>
                <td>{user.id}</td>
                <td>{user.username}</td>
                <td>
                  {editingRole?.userId === user.id ? (
                    <span style={{ display: "flex", gap: 6 }}>
                      <select
                        value={editingRole.role}
                        onChange={(e) => setEditingRole({ userId: user.id, role: e.target.value as UserRole })}
                      >
                        {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                      </select>
                      <button onClick={() => handleRoleChange(user.id)}>Save</button>
                      <button onClick={() => setEditingRole(null)}>Cancel</button>
                    </span>
                  ) : (
                    <span className={`role-badge role-${user.role}`}>{user.role}</span>
                  )}
                </td>
                <td>
                  <div className="actions-cell">
                    {editingRole?.userId !== user.id && (
                      <button onClick={() => { setEditingRole({ userId: user.id, role: user.role }); setActionError(null); }}>
                        Change Role
                      </button>
                    )}
                    {resetPassword?.userId === user.id ? (
                      <span style={{ display: "flex", gap: 6 }}>
                        <input
                          type="password"
                          placeholder="New password"
                          value={resetPassword.value}
                          onChange={(e) => setResetPassword({ userId: user.id, value: e.target.value })}
                        />
                        <button onClick={() => handlePasswordReset(user.id)}>Save</button>
                        <button onClick={() => setResetPassword(null)}>Cancel</button>
                      </span>
                    ) : (
                      <button onClick={() => { setResetPassword({ userId: user.id, value: "" }); setActionError(null); }}>
                        Reset Password
                      </button>
                    )}
                    {user.role !== "admin" && (
                      <button
                        onClick={() => toggleExpand(user.id)}
                        style={{ background: expandedUser === user.id ? "#6b6375" : undefined, borderColor: expandedUser === user.id ? "#6b6375" : undefined }}
                      >
                        {expandedUser === user.id ? "Hide Permissions" : "Permissions"}
                      </button>
                    )}
                    <button className="danger" onClick={() => handleDelete(user.id, user.username)}>
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
              {expandedUser === user.id && (
                <tr key={`${user.id}-perms`}>
                  <td colSpan={4}>
                    <div className="permissions-panel">
                      <strong>Business Case Access</strong>
                      <p style={{ margin: "4px 0 10px", color: "var(--text-muted)", fontSize: 13 }}>
                        Toggle which business cases this user can see and edit.
                      </p>
                      <div className="permissions-grid">
                        {businessCases.map((bc) => {
                          const granted = permissions[user.id]?.has(bc.id) ?? false;
                          return (
                            <label key={bc.id} className="permission-item">
                              <input
                                type="checkbox"
                                checked={granted}
                                onChange={() => handleTogglePermission(user.id, bc.id)}
                              />
                              <span>{bc.name}</span>
                            </label>
                          );
                        })}
                        {businessCases.length === 0 && (
                          <span style={{ color: "var(--text-muted)", fontSize: 13 }}>No business cases exist yet.</span>
                        )}
                      </div>
                    </div>
                  </td>
                </tr>
              )}
            </>
          ))}
        </tbody>
      </table>
    </div>
  );
}
