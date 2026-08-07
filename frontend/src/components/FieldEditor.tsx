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
  const [options, setOptions] = useState<string[]>(field?.options ?? []);
  const [newOptionText, setNewOptionText] = useState("");
  const initialRegex = field?.validation_rule?.regex ?? "";
  const [regexMode, setRegexMode] = useState<string>(() => {
    if (!initialRegex) return "none";
    if (initialRegex === "^[0-9]+$") return "numbers";
    if (initialRegex === "^[A-Za-z\\s]+$") return "letters";
    if (initialRegex === "^[A-Za-z0-9\\s]+$") return "alphanumeric";
    if (initialRegex === "^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$") return "email";
    return "custom";
  });
  const [regex, setRegex] = useState(initialRegex);
  const [maxLength, setMaxLength] = useState<string>(
    field?.validation_rule?.max_length?.toString() ?? ""
  );
  const [uppercase, setUppercase] = useState(field?.validation_rule?.uppercase ?? false);
  const [unique, setUnique] = useState(field?.validation_rule?.unique ?? false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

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
          ? options.length > 0 ? options : null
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
          <label>Options List</label>
          <div className="options-manager" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {options.length > 0 ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', padding: '8px', border: '1px solid #ddd', borderRadius: '4px', minHeight: '38px', backgroundColor: '#fafafa' }}>
                {options.map((opt, idx) => (
                  <div key={idx} style={{ display: 'flex', alignItems: 'center', backgroundColor: '#e2e8f0', padding: '2px 8px', borderRadius: '16px', fontSize: '14px' }}>
                    <span>{opt}</span>
                    <button 
                      type="button" 
                      onClick={() => setOptions(options.filter((_, i) => i !== idx))}
                      style={{ background: 'none', border: 'none', marginLeft: '4px', cursor: 'pointer', color: '#64748b', padding: '0 4px', fontSize: '14px' }}
                      title="Remove option"
                    >
                      &times;
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ padding: '8px', border: '1px dashed #ccc', borderRadius: '4px', color: '#888', fontSize: '14px' }}>
                No options added yet.
              </div>
            )}
            
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
                value={newOptionText}
                onChange={(e) => setNewOptionText(e.target.value)}
                placeholder="Type new option..."
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (newOptionText.trim()) {
                      if (!options.includes(newOptionText.trim())) {
                        setOptions([...options, newOptionText.trim()]);
                      }
                      setNewOptionText("");
                    }
                  }
                }}
                style={{ flex: 1 }}
              />
              <button 
                type="button" 
                onClick={() => {
                  if (newOptionText.trim()) {
                    if (!options.includes(newOptionText.trim())) {
                      setOptions([...options, newOptionText.trim()]);
                    }
                    setNewOptionText("");
                  }
                }}
              >
                Add
              </button>
              <button 
                type="button" 
                className="secondary" 
                onClick={() => setNewOptionText("")}
                disabled={!newOptionText}
              >
                Clear
              </button>
            </div>
          </div>
        </div>
      )}

      {fieldType === "text" && (
        <div className="form-row">
          <label>Format Validation (Regex)</label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <label style={{ fontWeight: 'normal', display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
              <input type="radio" name="regexMode" value="none" checked={regexMode === "none"} onChange={() => { setRegexMode("none"); setRegex(""); }} style={{ marginTop: '4px' }} />
              <div>
                <div>No restrictions</div>
                <div style={{ fontSize: '12px', color: '#64748b' }}>Allow any characters without validation</div>
              </div>
            </label>
            <label style={{ fontWeight: 'normal', display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
              <input type="radio" name="regexMode" value="numbers" checked={regexMode === "numbers"} onChange={() => { setRegexMode("numbers"); setRegex("^[0-9]+$"); }} style={{ marginTop: '4px' }} />
              <div>
                <div>Numbers only</div>
                <div style={{ fontSize: '12px', color: '#64748b' }}>Only allow digits 0-9 (Regex: ^[0-9]+$)</div>
              </div>
            </label>
            <label style={{ fontWeight: 'normal', display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
              <input type="radio" name="regexMode" value="letters" checked={regexMode === "letters"} onChange={() => { setRegexMode("letters"); setRegex("^[A-Za-z\\s]+$"); }} style={{ marginTop: '4px' }} />
              <div>
                <div>Letters only</div>
                <div style={{ fontSize: '12px', color: '#64748b' }}>Only allow alphabets A-Z (Regex: ^[A-Za-z\s]+$)</div>
              </div>
            </label>
            <label style={{ fontWeight: 'normal', display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
              <input type="radio" name="regexMode" value="alphanumeric" checked={regexMode === "alphanumeric"} onChange={() => { setRegexMode("alphanumeric"); setRegex("^[A-Za-z0-9\\s]+$"); }} style={{ marginTop: '4px' }} />
              <div>
                <div>Alphanumeric (Letters & Numbers)</div>
                <div style={{ fontSize: '12px', color: '#64748b' }}>Allow combination of alphabets and digits</div>
              </div>
            </label>
            <label style={{ fontWeight: 'normal', display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
              <input type="radio" name="regexMode" value="email" checked={regexMode === "email"} onChange={() => { setRegexMode("email"); setRegex("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$"); }} style={{ marginTop: '4px' }} />
              <div>
                <div>Email format</div>
                <div style={{ fontSize: '12px', color: '#64748b' }}>Must be a valid email address structure</div>
              </div>
            </label>
            <label style={{ fontWeight: 'normal', display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
              <input type="radio" name="regexMode" value="custom" checked={regexMode === "custom"} onChange={() => { setRegexMode("custom"); }} style={{ marginTop: '4px' }} />
              <div>
                <div>Custom Regex</div>
                <div style={{ fontSize: '12px', color: '#64748b' }}>Type your own custom regular expression</div>
              </div>
            </label>
            
            {regexMode === "custom" && (
              <input 
                type="text" 
                value={regex} 
                onChange={(e) => setRegex(e.target.value)} 
                placeholder="^[A-Z0-9]{1,7}$" 
                style={{ marginTop: '4px' }}
              />
            )}
          </div>
        </div>
      )}

      {(fieldType === "text" || fieldType === "dropdown") && (
        <div className="form-row" style={{ marginTop: '16px', borderTop: '1px solid #eaeaea', paddingTop: '16px' }}>
          <button 
            type="button" 
            className="secondary" 
            onClick={() => setShowAdvanced(!showAdvanced)}
            style={{ width: '100%', textAlign: 'left', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc', color: '#334155' }}
          >
            <span>Advanced Settings (Opsional)</span>
            <span>{showAdvanced ? "▲" : "▼"}</span>
          </button>
          
          {showAdvanced && (
            <div style={{ marginTop: '16px', padding: '16px', backgroundColor: '#f8fafc', borderRadius: '4px', border: '1px solid #e2e8f0' }}>
              {fieldType === "text" && (
                <div className="form-row">
                  <label>Max Length</label>
                  <input type="number" value={maxLength} onChange={(e) => setMaxLength(e.target.value)} placeholder="e.g. 50" />
                </div>
              )}
              {fieldType === "text" && (
                <div className="form-row checkbox-row">
                  <label>
                    <input type="checkbox" checked={uppercase} onChange={(e) => setUppercase(e.target.checked)} />
                    Force uppercase
                  </label>
                </div>
              )}
              <div className="form-row checkbox-row">
                <label>
                  <input type="checkbox" checked={unique} onChange={(e) => setUnique(e.target.checked)} />
                  Unique value
                </label>
              </div>
            </div>
          )}
        </div>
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
