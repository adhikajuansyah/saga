import { useState, type FormEvent } from "react";
import { extractErrorMessage } from "../api/errors";
import type { FieldDefinition } from "../types";

interface DynamicFormProps {
  fields: FieldDefinition[];
  initialValues?: Record<string, unknown>;
  onSubmit: (values: Record<string, unknown>) => Promise<void>;
  onCancel?: () => void;
  submitLabel?: string;
}

function validateField(field: FieldDefinition, rawValue: unknown): string | null {
  const isEmpty = rawValue === undefined || rawValue === null || rawValue === "";

  if (field.is_required && isEmpty) {
    return `${field.field_label} is required`;
  }
  if (isEmpty) {
    return null;
  }

  if (field.field_type === "text" || field.field_type === "dropdown") {
    let value = String(rawValue);
    const rule = field.validation_rule;
    if (rule?.uppercase) {
      value = value.toUpperCase();
    }
    if (rule?.max_length && value.length > rule.max_length) {
      return `${field.field_label} must be at most ${rule.max_length} characters`;
    }
    if (rule?.regex) {
      const re = new RegExp(`^(?:${rule.regex})$`);
      if (!re.test(value)) {
        return `${field.field_label} does not match the required format`;
      }
    }
  }

  if (field.field_type === "dropdown" && field.options && !field.options.includes(String(rawValue))) {
    return `${field.field_label} must be one of: ${field.options.join(", ")}`;
  }

  return null;
}

function normalizeValue(field: FieldDefinition, rawValue: unknown): unknown {
  if (rawValue === "" || rawValue === undefined) {
    return null;
  }
  if (field.field_type === "number") {
    return Number(rawValue);
  }
  if (field.field_type === "checkbox") {
    return Boolean(rawValue);
  }
  if ((field.field_type === "text" || field.field_type === "dropdown") && field.validation_rule?.uppercase) {
    return String(rawValue).toUpperCase();
  }
  return rawValue;
}

export default function DynamicForm({
  fields,
  initialValues,
  onSubmit,
  onCancel,
  submitLabel = "Save",
}: DynamicFormProps) {
  const [values, setValues] = useState<Record<string, unknown>>(initialValues ?? {});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  function handleChange(field: FieldDefinition, rawValue: unknown) {
    setValues((prev) => ({ ...prev, [field.field_name]: rawValue }));
    setErrors((prev) => ({ ...prev, [field.field_name]: validateField(field, rawValue) ?? "" }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);

    const newErrors: Record<string, string> = {};
    const payload: Record<string, unknown> = {};
    for (const field of fields) {
      const rawValue = values[field.field_name];
      const error = validateField(field, rawValue);
      if (error) {
        newErrors[field.field_name] = error;
      }
      payload[field.field_name] = normalizeValue(field, rawValue);
    }

    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(payload);
    } catch (err) {
      setFormError(extractErrorMessage(err, "Failed to save record"));
    } finally {
      setSubmitting(false);
    }
  }

  function renderInput(field: FieldDefinition) {
    const value = values[field.field_name] ?? "";

    if (field.field_type === "dropdown") {
      return (
        <select
          value={String(value)}
          onChange={(e) => handleChange(field, e.target.value)}
        >
          <option value="">-- Select --</option>
          {field.options?.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      );
    }

    if (field.field_type === "checkbox") {
      return (
        <input
          type="checkbox"
          checked={Boolean(value)}
          onChange={(e) => handleChange(field, e.target.checked)}
        />
      );
    }

    if (field.field_type === "date") {
      return (
        <input
          type="date"
          value={value ? String(value) : ""}
          onChange={(e) => handleChange(field, e.target.value)}
        />
      );
    }

    if (field.field_type === "number") {
      return (
        <input
          type="number"
          value={value as string | number}
          onChange={(e) => handleChange(field, e.target.value)}
        />
      );
    }

    return (
      <input
        type="text"
        value={value as string}
        maxLength={field.validation_rule?.max_length}
        onChange={(e) => handleChange(field, e.target.value)}
      />
    );
  }

  return (
    <form className="dynamic-form" onSubmit={handleSubmit}>
      {fields.map((field) => (
        <div className="form-row" key={field.field_name}>
          <label>
            {field.field_label}
            {field.is_required && <span className="required">*</span>}
          </label>
          {renderInput(field)}
          {errors[field.field_name] && <div className="field-error">{errors[field.field_name]}</div>}
        </div>
      ))}

      {formError && <div className="form-error">{formError}</div>}

      <div className="form-actions">
        <button type="submit" disabled={submitting}>
          {submitting ? "Saving..." : submitLabel}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} disabled={submitting}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
