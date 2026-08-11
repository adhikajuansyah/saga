import type { ReactNode } from "react";
import type { SystemLog } from "../api/logs";

interface Props {
  entityName: string;
  logs: SystemLog[];
  onClose: () => void;
  loading?: boolean;
}

export default function SystemLogViewer({ entityName, logs, onClose, loading }: Props) {
  function renderChanges(oldData: Record<string, unknown> | null, newData: Record<string, unknown> | null, action: string) {
    if (action.toUpperCase().includes("CREATE")) return <span className="audit-note create">Data baru ditambahkan.</span>;
    if (action.toUpperCase().includes("DELETE")) return <span className="audit-note delete">Data dihapus.</span>;
    if (!oldData || !newData) return <span>—</span>;

    const changes: ReactNode[] = [];
    const allKeys = Array.from(new Set([...Object.keys(oldData), ...Object.keys(newData)]));
    allKeys.forEach((key) => {
      const oldValue = oldData[key];
      const newValue = newData[key];
      
      const oldStr = typeof oldValue === 'object' && oldValue !== null ? JSON.stringify(oldValue) : (oldValue ? String(oldValue) : "(kosong)");
      const newStr = typeof newValue === 'object' && newValue !== null ? JSON.stringify(newValue) : (newValue ? String(newValue) : "(kosong)");

      if ((key === "password" || key === "hashed_password") && oldStr !== newStr) {
        changes.push(<div key={key} className="audit-diff-row"><span className="audit-diff-key">password</span><span className="audit-diff-note">Password diubah</span></div>);
      } else if (oldStr !== newStr) {
        changes.push(<div key={key} className="audit-diff-row"><span className="audit-diff-key">{key}</span><span className="audit-diff-old">{oldStr}</span><span className="audit-diff-arrow">→</span><span className="audit-diff-new">{newStr}</span></div>);
      }
    });
    return changes.length > 0 ? <div className="audit-diff">{changes}</div> : <span className="audit-note">Tidak ada nilai data yang berubah.</span>;
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal system-log-modal" role="dialog" aria-modal="true" aria-labelledby="system-log-title" onClick={(event) => event.stopPropagation()}>
        <div className="modal-header"><div><span className="modal-kicker">System audit trail</span><h2 id="system-log-title">{entityName}</h2></div><button className="secondary" type="button" onClick={onClose}>Close</button></div>
        <div className="table-responsive system-log-scroll">
          {loading ? <div className="system-log-loading"><span className="loading-ring" />Loading audit history...</div> : (
            <table className="admin-table system-log-table">
              <thead><tr><th>Action</th><th>Changed by</th><th>Timestamp</th><th>Changes</th></tr></thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td><span className={`audit-action audit-action-${log.action.toLowerCase()}`}>{log.action.toUpperCase()}</span></td>
                    <td>{log.changed_by || "System"}</td>
                    <td>{new Date(log.changed_at.endsWith("Z") ? log.changed_at : `${log.changed_at}Z`).toLocaleString("id-ID", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" })}</td>
                    <td>{renderChanges(log.old_data, log.new_data, log.action)}</td>
                  </tr>
                ))}
                {logs.length === 0 && <tr><td colSpan={4} className="admin-empty"><strong>No audit history yet</strong><span>Changes for this item will appear here.</span></td></tr>}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
