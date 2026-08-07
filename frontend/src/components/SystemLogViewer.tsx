import React from "react";
import type { SystemLog } from "../api/logs";

interface Props {
  entityName: string;
  logs: SystemLog[];
  onClose: () => void;
  loading?: boolean;
}

export default function SystemLogViewer({ entityName, logs, onClose, loading }: Props) {
  const renderChanges = (oldData: any, newData: any, action: string) => {
    if (action.toUpperCase() === "CREATE") {
      return <span className="audit-note create">Data baru ditambahkan.</span>;
    }
    if (action.toUpperCase() === "DELETE") {
      return <span className="audit-note delete">Data dihapus.</span>;
    }

    if (!oldData || !newData) return <span>-</span>;

    const changes: React.ReactNode[] = [];
    const allKeys = Array.from(new Set([...Object.keys(oldData), ...Object.keys(newData)]));

    allKeys.forEach(key => {
      const oldVal = oldData[key];
      const newVal = newData[key];
      // Skip password fields from showing diff values
      if (key === "password" || key === "hashed_password") {
        if (oldVal !== newVal) {
          changes.push(
            <div key={key} className="audit-diff-row">
              <span className="audit-diff-key">{key}</span>
              <span className="audit-diff-note">Password diubah</span>
            </div>
          );
        }
        return;
      }
      
      if (oldVal !== newVal) {
        changes.push(
          <div key={key} className="audit-diff-row">
            <span className="audit-diff-key">{key}</span>
            <span className="audit-diff-old">{oldVal ? String(oldVal) : "(kosong)"}</span>
            <span className="audit-diff-arrow">➔</span>
            <span className="audit-diff-new">{newVal ? String(newVal) : "(kosong)"}</span>
          </div>
        );
      }
    });

    if (changes.length === 0) return <span className="audit-note">Tidak ada nilai data yang berubah.</span>;
    return <div className="audit-diff">{changes}</div>;
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 900, width: '90%' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Audit Trail ({entityName})</h2>
          <button className="secondary" onClick={onClose}>Close</button>
        </div>
        <div className="table-responsive" style={{ maxHeight: "70vh", overflowY: "auto" }}>
          {loading ? (
            <div style={{ padding: 20, textAlign: "center" }}>Loading logs...</div>
          ) : (
            <table className="dynamic-table">
              <thead>
                <tr>
                  <th colSpan={3} className="audit-log-col">LOG</th>
                  <th className="audit-changes-col">CHANGES</th>
                </tr>
                <tr>
                  <th>Action</th>
                  <th>User</th>
                  <th>Timestamp</th>
                  <th>Detail Perubahan</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log, index) => (
                  <tr key={index}>
                    <td>
                      <span className={`audit-action audit-action-${log.action.toLowerCase()}`}>
                        {log.action.toUpperCase()}
                      </span>
                    </td>
                    <td>{log.changed_by || "System"}</td>
                    <td>
                      {new Date(log.changed_at.endsWith("Z") ? log.changed_at : log.changed_at + "Z").toLocaleString("id-ID", { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </td>
                    <td>{renderChanges(log.old_data, log.new_data, log.action)}</td>
                  </tr>
                ))}
                {logs.length === 0 && (
                  <tr><td colSpan={4} className="empty-row">No history records found.</td></tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
