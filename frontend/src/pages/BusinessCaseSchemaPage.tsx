import { Fragment, useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { createFieldDefinition, deleteFieldDefinition, getBusinessCase, updateFieldDefinition } from "../api/businessCases";
import { extractErrorMessage } from "../api/errors";
import { getSystemLogs, type SystemLog } from "../api/logs";
import type { BusinessCaseDetail, FieldDefinition, FieldType } from "../types";
import FieldEditor from "../components/FieldEditor";
import SystemLogViewer from "../components/SystemLogViewer";

const TYPE_LABELS: Record<FieldType, string> = {
  text: "Text",
  number: "Number",
  date: "Date",
  dropdown: "Dropdown",
  checkbox: "Checkbox",
};

function validationItems(field: FieldDefinition) {
  const items: string[] = [];
  if (field.options?.length) items.push(`${field.options.length} options`);
  if (field.validation_rule?.regex) items.push("Pattern");
  if (field.validation_rule?.max_length) items.push(`Max ${field.validation_rule.max_length}`);
  if (field.validation_rule?.uppercase) items.push("Uppercase");
  if (field.validation_rule?.unique) items.push("Unique");
  return items;
}

export default function BusinessCaseSchemaPage() {
  const { slug } = useParams<{ slug: string }>();
  const [businessCase, setBusinessCase] = useState<BusinessCaseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingField, setEditingField] = useState<FieldDefinition | null>(null);
  const [showNewField, setShowNewField] = useState(false);
  const [logs, setLogs] = useState<SystemLog[]>([]);
  const [viewingLogsFor, setViewingLogsFor] = useState<FieldDefinition | null>(null);

  const load = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    try {
      const bc = await getBusinessCase(slug);
      setBusinessCase(bc);
      setLogs(await getSystemLogs("business_case", bc.id));
    } catch (loadError) {
      setError(extractErrorMessage(loadError, "Gagal memuat schema"));
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <div className="page records-loading"><span className="loading-ring" />Loading schema...</div>;
  if (error || !businessCase || !slug) {
    return (
      <div className="page records-state-panel">
        <strong>Schema tidak dapat dimuat</strong>
        <span>{error || "Mapping Workspace tidak ditemukan."}</span>
        <Link to="/mapping-workspaces">Kembali ke Mapping Workspaces</Link>
      </div>
    );
  }

  const fields = [...businessCase.field_definitions].sort((a, b) => a.display_order - b.display_order);
  const nextOrder = fields.length > 0 ? Math.max(...fields.map((field) => field.display_order)) + 1 : 1;
  const requiredFields = fields.filter((field) => field.is_required).length;
  const fieldTypes = new Set(fields.map((field) => field.field_type)).size;

  async function handleCreate(payload: Omit<FieldDefinition, "id" | "business_case_id">) {
    await createFieldDefinition(slug!, payload);
    setShowNewField(false);
    await load();
  }

  async function handleUpdate(payload: Omit<FieldDefinition, "id" | "business_case_id">) {
    if (!editingField) return;
    await updateFieldDefinition(slug!, editingField.id, payload);
    setEditingField(null);
    await load();
  }

  async function handleDelete(field: FieldDefinition) {
    if (!window.confirm(`Delete field “${field.field_label}”? Existing values for this field will no longer be shown in the workspace.`)) return;
    try {
      await deleteFieldDefinition(slug!, field.id);
      await load();
    } catch (deleteError) {
      setError(extractErrorMessage(deleteError, "Failed to delete field"));
    }
  }

  return (
    <div className="page schema-page">
      <nav className="records-breadcrumb" aria-label="Breadcrumb">
        <Link to="/mapping-workspaces">Mapping Workspaces</Link><span aria-hidden="true">/</span><Link to={`/mapping-workspaces/${slug}`}>{businessCase.name}</Link><span aria-hidden="true">/</span><span>Edit Schema</span>
      </nav>

      <section className="schema-hero">
        <div className="schema-hero-copy">
          <p className="schema-eyebrow">Schema configuration</p>
          <h1>{businessCase.name}</h1>
          <p>Define how users enter data and how every value is validated before it moves downstream.</p>
        </div>
        <button type="button" className={`schema-add-button${showNewField ? " is-close" : ""}`} onClick={() => { setEditingField(null); setShowNewField((visible) => !visible); }}>
          {showNewField ? (
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" stroke="currentColor"><path d="M18 6L6 18M6 6l12 12" /></svg>
          ) : (
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          )}
          {showNewField ? "Close editor" : "Add field"}
        </button>
      </section>

      <section className="schema-summary" aria-label="Schema summary">
        <article><span>01</span><div><strong>{fields.length}</strong><p>Total fields</p></div></article>
        <article><span>02</span><div><strong>{requiredFields}</strong><p>Required fields</p></div></article>
        <article><span>03</span><div><strong>{fieldTypes}</strong><p>Field types used</p></div></article>
      </section>

      {showNewField && (
        <section className="schema-editor-panel">
          <div className="schema-editor-heading"><div><span>Field {nextOrder}</span><h2>Add schema field</h2></div><p>Create a reusable definition for data entry and validation.</p></div>
          <FieldEditor nextDisplayOrder={nextOrder} onSave={handleCreate} onCancel={() => setShowNewField(false)} />
        </section>
      )}

      <section className="schema-table-card">
        <header className="schema-table-heading">
          <div><p>Field definitions</p><h2>Schema structure</h2></div>
          <span>Ordered from top to bottom in the record form</span>
        </header>

        <div className="table-responsive schema-table-scroll">
          <table className="schema-table">
            <thead><tr><th>Order</th><th>Field</th><th>Type</th><th>Requirement</th><th>Validation</th><th>Actions</th></tr></thead>
            <tbody>
              {fields.map((field) => {
                const validations = validationItems(field);
                return (
                  <Fragment key={field.id}>
                    <tr>
                      <td><span className="schema-order">{String(field.display_order).padStart(2, "0")}</span></td>
                      <td><div className="schema-field-name"><strong>{field.field_label}</strong><code>{field.field_name}</code></div></td>
                      <td><span className={`schema-type type-${field.field_type}`}>{TYPE_LABELS[field.field_type]}</span></td>
                      <td>{field.is_required ? <span className="schema-required">Required</span> : <span className="schema-optional">Optional</span>}</td>
                      <td>
                        {validations.length > 0 ? <div className="schema-validations">{validations.map((item) => <span key={item}>{item}</span>)}</div> : <span className="data-empty">No validation</span>}
                      </td>
                      <td className="schema-actions">
                        <button type="button" onClick={() => { setShowNewField(false); setEditingField(field); }}>Edit</button>
                        <button type="button" className="secondary" onClick={() => setViewingLogsFor(field)}>Logs</button>
                        <button type="button" className="danger" onClick={() => handleDelete(field)}>Delete</button>
                      </td>
                    </tr>
                    {editingField?.id === field.id && (
                      <tr className="schema-edit-row"><td colSpan={6}>
                        <div className="schema-inline-editor">
                          <div className="schema-editor-heading"><div><span>Editing field</span><h2>{field.field_label}</h2></div><p>The field key is locked to protect existing data.</p></div>
                          <FieldEditor field={field} nextDisplayOrder={nextOrder} onSave={handleUpdate} onCancel={() => setEditingField(null)} />
                        </div>
                      </td></tr>
                    )}
                  </Fragment>
                );
              })}
              {fields.length === 0 && (
                <tr><td colSpan={6} className="schema-empty"><span>+</span><strong>No schema fields yet</strong><p>Add the first field to make this Mapping Workspace ready for data entry.</p></td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="schema-table-card" style={{ marginTop: '32px' }}>
        <header className="schema-table-heading">
          <div><p>Audit trail</p><h2>Action logs</h2></div>
          <span>History of field definition changes</span>
        </header>
        <div className="table-responsive schema-table-scroll system-log-scroll">
          <table className="schema-table admin-table system-log-table">
            <thead><tr><th>Action</th><th>Changed by</th><th>Timestamp</th><th>Changes</th></tr></thead>
            <tbody>
              {logs.filter(log => log.action.includes("field")).map((log) => (
                <tr key={log.id}>
                  <td><span className={`audit-action audit-action-${log.action.toLowerCase()}`}>{log.action.toUpperCase()}</span></td>
                  <td>{log.changed_by || "System"}</td>
                  <td>{new Date(log.changed_at.endsWith("Z") ? log.changed_at : `${log.changed_at}Z`).toLocaleString("id-ID", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" })}</td>
                  <td>
                    {log.action === "create_field" && <span className="audit-note create">Field ditambahkan.</span>}
                    {log.action === "delete_field" && <span className="audit-note delete">Field dihapus.</span>}
                    {log.action === "update_field" && log.old_data && log.new_data && (
                      <div className="audit-diff">
                        {Array.from(new Set([...Object.keys(log.old_data), ...Object.keys(log.new_data)])).map(key => {
                          const oldV = log.old_data![key];
                          const newV = log.new_data![key];
                          
                          const oldStr = typeof oldV === 'object' && oldV !== null ? JSON.stringify(oldV) : (oldV ? String(oldV) : "(kosong)");
                          const newStr = typeof newV === 'object' && newV !== null ? JSON.stringify(newV) : (newV ? String(newV) : "(kosong)");

                          if (oldStr === newStr) return null;
                          return (
                            <div key={key} className="audit-diff-row">
                              <span className="audit-diff-key">{key}</span>
                              <span className="audit-diff-old">{oldStr}</span>
                              <span className="audit-diff-arrow">→</span>
                              <span className="audit-diff-new">{newStr}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {logs.filter(log => log.action.includes("field")).length === 0 && (
                <tr><td colSpan={4} className="schema-empty"><span>-</span><strong>No audit history</strong><p>Changes for this schema will appear here.</p></td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {viewingLogsFor && (
        <SystemLogViewer 
          entityName={`Field: ${viewingLogsFor.field_label}`} 
          logs={logs.filter(log => log.old_data?.field_name === viewingLogsFor.field_name || log.new_data?.field_name === viewingLogsFor.field_name)} 
          onClose={() => setViewingLogsFor(null)} 
          loading={false} 
        />
      )}
    </div>
  );
}
