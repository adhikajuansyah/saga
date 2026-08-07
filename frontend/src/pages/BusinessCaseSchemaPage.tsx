import { Fragment, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  createFieldDefinition,
  deleteFieldDefinition,
  getBusinessCase,
  updateFieldDefinition,
} from "../api/businessCases";
import type { BusinessCaseDetail, FieldDefinition } from "../types";
import FieldEditor from "../components/FieldEditor";

export default function BusinessCaseSchemaPage() {
  const { slug } = useParams<{ slug: string }>();
  const [businessCase, setBusinessCase] = useState<BusinessCaseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [editingField, setEditingField] = useState<FieldDefinition | null>(null);
  const [showNewField, setShowNewField] = useState(false);

  function load() {
    if (!slug) return;
    setLoading(true);
    getBusinessCase(slug)
      .then(setBusinessCase)
      .catch((err) => {
        console.error(err);
        alert("Gagal memuat: " + (err.response?.data?.detail || err.message));
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  if (loading) return <div className="page">Loading...</div>;
  if (!businessCase || !slug) return <div className="page">Business Case tidak ditemukan atau gagal dimuat.</div>;

  const fields = businessCase.field_definitions;
  const nextOrder = fields.length > 0 ? Math.max(...fields.map((f) => f.display_order)) + 1 : 1;

  async function handleCreate(payload: Omit<FieldDefinition, "id" | "business_case_id">) {
    await createFieldDefinition(slug!, payload);
    setShowNewField(false);
    load();
  }

  async function handleUpdate(payload: Omit<FieldDefinition, "id" | "business_case_id">) {
    if (!editingField) return;
    await updateFieldDefinition(slug!, editingField.id, payload);
    setEditingField(null);
    load();
  }

  async function handleDelete(field: FieldDefinition) {
    if (!confirm(`Delete field "${field.field_label}"?`)) return;
    await deleteFieldDefinition(slug!, field.id);
    load();
  }

  return (
    <div className="page">
      <div className="page-header">
        <h1>{businessCase.name} - Schema</h1>
        <button onClick={() => setShowNewField((v) => !v)}>
          {showNewField ? "Cancel" : "Add Field"}
        </button>
      </div>

      {showNewField && (
        <FieldEditor nextDisplayOrder={nextOrder} onSave={handleCreate} onCancel={() => setShowNewField(false)} />
      )}

      <table className="dynamic-table">
        <thead>
          <tr>
            <th>Order</th>
            <th>Field Name</th>
            <th>Label</th>
            <th>Type</th>
            <th>Required</th>
            <th>Validation</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {fields.map((field) => (
            <Fragment key={field.id}>
              <tr>
                <td>{field.display_order}</td>
                <td>{field.field_name}</td>
                <td>{field.field_label}</td>
                <td>{field.field_type}</td>
                <td>{field.is_required ? "Yes" : "No"}</td>
                <td>
                  {field.options && <div>Options: {field.options.join(", ")}</div>}
                  {field.validation_rule?.regex && <div>Regex: {field.validation_rule.regex}</div>}
                  {field.validation_rule?.max_length && (
                    <div>Max length: {field.validation_rule.max_length}</div>
                  )}
                  {field.validation_rule?.uppercase && <div>Uppercase</div>}
                  {field.validation_rule?.unique && <div>Unique</div>}
                </td>
                <td className="actions-cell">
                  <button onClick={() => setEditingField(field)}>Edit</button>
                  <button className="danger" onClick={() => handleDelete(field)}>
                    Delete
                  </button>
                </td>
              </tr>
              {editingField?.id === field.id && (
                <tr>
                  <td colSpan={7}>
                    <FieldEditor
                      field={field}
                      nextDisplayOrder={nextOrder}
                      onSave={handleUpdate}
                      onCancel={() => setEditingField(null)}
                    />
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}
