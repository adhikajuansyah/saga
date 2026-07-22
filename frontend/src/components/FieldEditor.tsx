import { useState, type FormEvent } from "react";
import { extractErrorMessage } from "../api/errors";
import type { FieldDefinition, FieldType } from "../types";

interface FieldEditorProps {
  field?: FieldDefinition;
  nextDisplayOrder: number;
  onSave: (payload: Omit<FieldDefinition, "id" | "business_case_id">) => Promise<void>;
  onCancel: () => void;
}

const FIELD_TYPES: FieldType[] = ["text", "number", "date", "dropdown", "checkbox"];

export default function FieldEditor({ field, nextDisplayOrder, onSave, onCancel }: FieldEditorProps) {
  const [fieldName, setFieldName] = useState(field?.field_name ?? "");
  const [fieldLabel, setFieldLabel] = useState(field?.field_label ?? "");
  const [fieldType, setFieldType] = useState<FieldType>(field?.field_type ?? "text");
  const [isRequired, setIsRequired] = useState(field?.is_required ?? false);
  const [optionsText, setOptionsText] = useState((field?.options ?? []).join(", "));
  const [regex, setRegex] = useState(field?.validation_rule?.regex ?? "");
  const [maxLength, setMaxLength] = useState<string>(
    field?.validation_rule?.max_length?.toString() ?? ""
  );
  const [uppercase, setUppercase] = useState(field?.validation_rule?.uppercase ?? false);
  const [unique, setUnique] = useState(field?.validation_rule?.unique ?? false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!fieldName.trim() || !fieldLabel.trim()) {
      setError("Field name and label are required");
      return;
    }

    const validationRule: Record<string, unknown> = {};
    if (regex.trim()) validationRule.regex = regex.trim();
    if (maxLength.trim()) validationRule.max_length = Number(maxLength);
    if (uppercase) validationRule.uppercase = true;
    if (unique) validationRule.unique = true;

    const payload: Omit<FieldDefinition, "id" | "business_case_id"> = {
      field_name: fieldName.trim(),
      field_label: fieldLabel.trim(),
      field_type: fieldType,
      is_required: isRequired,
      validation_rule: Object.keys(validationRule).length > 0 ? validationRule : null,
      options:
        fieldType === "dropdown"
          ? optionsText
              .split(",")
              .map((o) => o.trim())
              .filter(Boolean)
          : null,
      display_order: field?.display_order ?? nextDisplayOrder,
    };

    setSaving(true);
    try {
      await onSave(payload);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to save field"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="field-editor" onSubmit={handleSubmit}>
      <div className="form-row">
        <label>Field Name (key)</label>
        <input
          type="text"
          value={fieldName}
          onChange={(e) => setFieldName(e.target.value)}
          disabled={!!field}
          placeholder="e.g. referral_code"
        />
      </div>
      <div className="form-row">
        <label>Field Label</label>
        <input type="text" value={fieldLabel} onChange={(e) => setFieldLabel(e.target.value)} />
      </div>
      <div className="form-row">
        <label>Field Type</label>
        <select value={fieldType} onChange={(e) => setFieldType(e.target.value as FieldType)}>
          {FIELD_TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </div>
      <div className="form-row checkbox-row">
        <label>
          <input type="checkbox" checked={isRequired} onChange={(e) => setIsRequired(e.target.checked)} />
          Required
        </label>
      </div>

      {fieldType === "dropdown" && (
        <div className="form-row">
          <label>Options (comma-separated)</label>
          <input
            type="text"
            value={optionsText}
            onChange={(e) => setOptionsText(e.target.value)}
            placeholder="OPTION_A, OPTION_B"
          />
        </div>
      )}

      {(fieldType === "text" || fieldType === "dropdown") && (
        <>
          <div className="form-row">
            <label>Max Length</label>
            <input type="number" value={maxLength} onChange={(e) => setMaxLength(e.target.value)} />
          </div>
          <div className="form-row">
            <label>Regex Pattern</label>
            <input type="text" value={regex} onChange={(e) => setRegex(e.target.value)} placeholder="^[A-Z0-9]{1,7}$" />
          </div>
          <div className="form-row checkbox-row">
            <label>
              <input type="checkbox" checked={uppercase} onChange={(e) => setUppercase(e.target.checked)} />
              Force uppercase
            </label>
          </div>
          <div className="form-row checkbox-row">
            <label>
              <input type="checkbox" checked={unique} onChange={(e) => setUnique(e.target.checked)} />
              Unique value
            </label>
          </div>
        </>
      )}

      {error && <div className="form-error">{error}</div>}

      <div className="form-actions">
        <button type="submit" disabled={saving}>
          {saving ? "Saving..." : "Save Field"}
        </button>
        <button type="button" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
      </div>
    </form>
  );
}
