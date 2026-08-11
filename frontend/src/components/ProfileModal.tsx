import { useState, type FormEvent } from "react";
import { updateUser } from "../api/users";
import { extractErrorMessage } from "../api/errors";
import type { User } from "../types";

interface ProfileModalProps {
  user: User;
  onClose: () => void;
}

export default function ProfileModal({ user, onClose }: ProfileModalProps) {
  const [username, setUsername] = useState(user.username);
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await updateUser(user.id, {
        username: username.trim(),
        password: password.trim() || undefined,
      });
      window.location.reload(); // Reload to refresh user context across the app
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to update profile"));
      setSaving(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={() => !saving && onClose()}>
      <div className="modal admin-edit-modal" role="dialog" aria-modal="true" aria-labelledby="profile-title" onClick={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <div>
            <span className="modal-kicker">My Account</span>
            <h2 id="profile-title">Profile Settings</h2>
          </div>
          <button className="secondary" type="button" onClick={onClose} disabled={saving}>Close</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="form-row">
            <label htmlFor="profile-username">Username or email</label>
            <input 
              id="profile-username" 
              value={username} 
              onChange={(event) => setUsername(event.target.value)} 
              required 
            />
          </div>
          <div className="form-row">
            <label htmlFor="profile-password">New password <small>Optional</small></label>
            <input 
              id="profile-password" 
              type="password" 
              placeholder="Leave blank to keep the current password" 
              value={password} 
              onChange={(event) => setPassword(event.target.value)} 
            />
          </div>
          {error && <div className="form-error">{error}</div>}
          <div className="form-actions">
            <button type="submit" disabled={saving}>{saving ? "Saving..." : "Save changes"}</button>
            <button type="button" className="secondary" onClick={onClose} disabled={saving}>Cancel</button>
          </div>
        </form>
      </div>
    </div>
  );
}
