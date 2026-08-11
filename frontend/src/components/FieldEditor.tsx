import { useState, useEffect, type FormEvent } from "react";
import { extractErrorMessage } from "../api/errors";
import type { FieldDefinition, FieldType } from "../types";

interface FieldEditorProps {
  field?: FieldDefinition;
  nextDisplayOrder: number;
  onSave: (payload: Omit<FieldDefinition, "id" | "business_case_id">) => Promise<void>;
  onCancel: () => void;
}

const FIELD_TYPES: Array<{ value: FieldType; label: string; description: string }> = [
  { value: "text", label: "Text", description: "Names, codes, and descriptions" },
  { value: "number", label: "Number", description: "Numeric and decimal values" },
  { value: "date", label: "Date", description: "Calendar date values" },
  { value: "dropdown", label: "Dropdown", description: "A controlled list of options" },
  { value: "checkbox", label: "Checkbox", description: "Yes or no values" },
];

const REGEX_OPTIONS = [
  { value: "none", label: "No restrictions", description: "Allow any characters", regex: "" },
  { value: "numbers", label: "Numbers only", description: "Only allow digits 0–9", regex: "^[0-9]+$" },
  { value: "letters", label: "Letters only", description: "Only allow alphabetic characters", regex: "^[A-Za-z\\s]+$" },
  { value: "alphanumeric", label: "Alphanumeric", description: "Allow letters and numbers", regex: "^[A-Za-z0-9\\s]+$" },
  { value: "email", label: "Email format", description: "Validate an email address structure", regex: "^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$" },
  { value: "custom", label: "Custom Regex", description: "Provide a custom validation pattern", regex: null },
];

function initialRegexMode(regex: string) {
  const match = REGEX_OPTIONS.find((option) => option.regex === regex && option.value !== "custom");
  return match?.value ?? "custom";
}

function normalizeFieldName(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "_");
}

export default function FieldEditor({ field, nextDisplayOrder, onSave, onCancel }: FieldEditorProps) {
  const initialRegex = field?.validation_rule?.regex ?? "";
  const [fieldName, setFieldName] = useState(field?.field_name ?? "");
  const [fieldLabel, setFieldLabel] = useState(field?.field_label ?? "");
  const [fieldType, setFieldType] = useState<FieldType | "">(field?.field_type ?? "");
  const [isRequired, setIsRequired] = useState(field?.is_required ?? false);
  const [options, setOptions] = useState<string[]>(field?.options ?? []);
  const [newOptionText, setNewOptionText] = useState("");
  const [regexMode, setRegexMode] = useState(() => initialRegexMode(initialRegex));
  const [regex, setRegex] = useState(initialRegex);
  const [maxLength, setMaxLength] = useState(field?.validation_rule?.max_length?.toString() ?? "");
  const [uppercase, setUppercase] = useState(field?.validation_rule?.uppercase ?? false);
  const [unique, setUnique] = useState(field?.validation_rule?.unique ?? false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(() => {
    if (!field) return true;
    return Boolean(field.validation_rule?.max_length || field.validation_rule?.uppercase || field.validation_rule?.unique);
  });

  const [cbLetters, setCbLetters] = useState(false);
  const [cbNumbers, setCbNumbers] = useState(false);
  const [cbSpaces, setCbSpaces] = useState(false);
  const [cbHyphen, setCbHyphen] = useState(false);
  const [cbDot, setCbDot] = useState(false);
  const [cbComma, setCbComma] = useState(false);
  const [cbApostrophe, setCbApostrophe] = useState(false);
  const [cbParentheses, setCbParentheses] = useState(false);
  const [cbUnderscore, setCbUnderscore] = useState(false);
  const [cbSlash, setCbSlash] = useState(false);
  const [otherChars, setOtherChars] = useState("");

  useEffect(() => {
    if (regexMode !== "custom") return;

    const hasSelection = cbLetters || cbNumbers || cbSpaces || cbHyphen || cbDot || cbComma || cbApostrophe || cbParentheses || cbUnderscore || cbSlash || otherChars.trim().length > 0;
    
    if (hasSelection) {
      let pattern = "^[";
      if (cbLetters) pattern += "A-Za-z";
      if (cbNumbers) pattern += "0-9";
      if (cbSpaces) pattern += "\\s";
      if (cbHyphen) pattern += "\\-";
      if (cbDot) pattern += "\\.";
      if (cbComma) pattern += ",";
      if (cbApostrophe) pattern += "'";
      if (cbParentheses) pattern += "()";
      if (cbUnderscore) pattern += "_";
      if (cbSlash) pattern += "/";
      
      const otherStr = otherChars.trim();
      if (otherStr) {
        const escaped = otherStr.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        pattern += escaped;
      }
      
      pattern += "]+$";
      setRegex(pattern);
    }
  }, [cbLetters, cbNumbers, cbSpaces, cbHyphen, cbDot, cbComma, cbApostrophe, cbParentheses, cbUnderscore, cbSlash, otherChars, regexMode]);

  function addOption() {
    const option = newOptionText.trim();
    if (!option) return;
    if (!options.includes(option)) setOptions((current) => [...current, option]);
    setNewOptionText("");
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setHasSubmitted(true);
    setError(null);
    if (!fieldName.trim() || !fieldLabel.trim() || !fieldType) {
      setError("Field name, label, and field type are required");
      return;
    }
    if (fieldType === "dropdown" && options.length === 0) {
      setError("Add at least one option for a dropdown field");
      return;
    }

    const validationRule: Record<string, unknown> = {};
    if (fieldType === "text" && regex.trim()) validationRule.regex = regex.trim();
    if (fieldType === "text" && maxLength.trim()) validationRule.max_length = Number(maxLength);
    if (fieldType === "text" && uppercase) validationRule.uppercase = true;
    if ((fieldType === "text" || fieldType === "dropdown") && unique) validationRule.unique = true;

    const payload: Omit<FieldDefinition, "id" | "business_case_id"> = {
      field_name: fieldName.replace(/^_|_$/g, "").trim(),
      field_label: fieldLabel.trim(),
      field_type: fieldType as FieldType,
      is_required: isRequired,
      validation_rule: Object.keys(validationRule).length > 0 ? validationRule : null,
      options: fieldType === "dropdown" ? options : null,
      display_order: field?.display_order ?? nextDisplayOrder,
    };

    setSaving(true);
    try {
      await onSave(payload);
    } catch (saveError) {
      setError(extractErrorMessage(saveError, "Failed to save field"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="field-editor schema-field-editor" onSubmit={handleSubmit}>
      <section className="field-editor-section">
        <div className="field-editor-section-title"><span>01</span><div><h3>Field information</h3><p>Set the key, label, and input type used in the record form.</p></div></div>
        <div className="field-editor-grid">
          <div className="form-row">
            <label htmlFor="schema-field-name">Field name <small>Database key</small></label>
            <input id="schema-field-name" type="text" value={fieldName} onChange={(event) => setFieldName(normalizeFieldName(event.target.value))} disabled={Boolean(field)} placeholder="referral_code" style={hasSubmitted && !fieldName.trim() ? { borderColor: 'red' } : {}} />
            <span className="field-help">Lowercase letters, numbers, and underscores.</span>
          </div>
          <div className="form-row">
            <label htmlFor="schema-field-label">Display label</label>
            <input id="schema-field-label" type="text" value={fieldLabel} onChange={(event) => setFieldLabel(event.target.value)} placeholder="Referral Code" style={hasSubmitted && !fieldLabel.trim() ? { borderColor: 'red' } : {}} />
            <span className="field-help">The label users see in forms and tables.</span>
          </div>
          <div className="form-row">
            <label htmlFor="schema-field-type">Field type</label>
            <select id="schema-field-type" value={fieldType} onChange={(event) => setFieldType(event.target.value as FieldType)} style={hasSubmitted && !fieldType ? { borderColor: 'red' } : {}}>
              <option value="" disabled>Select a field type</option>
              {FIELD_TYPES.map((type) => <option key={type.value} value={type.value}>{type.label} — {type.description}</option>)}
            </select>
          </div>
          <label className="schema-switch-card">
            <span><strong>Required field</strong><small>Users must provide a value.</small></span>
            <input type="checkbox" checked={isRequired} onChange={(event) => setIsRequired(event.target.checked)} />
          </label>
        </div>
      </section>

      {fieldType === "dropdown" && (
        <section className="field-editor-section">
          <div className="field-editor-section-title"><span>02</span><div><h3>Dropdown options</h3><p>Control the values users are allowed to select.</p></div></div>
          <div className="schema-options-manager">
            <div className={`schema-option-list${options.length === 0 ? " is-empty" : ""}`}>
              {options.length > 0 ? options.map((option) => (
                <span className="schema-option" key={option}>{option}<button type="button" onClick={() => setOptions((current) => current.filter((item) => item !== option))} aria-label={`Remove ${option}`}>×</button></span>
              )) : <span>No options added yet.</span>}
            </div>
            <div className="schema-option-input">
              <input type="text" value={newOptionText} onChange={(event) => setNewOptionText(event.target.value)} placeholder="Type a new option..." onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addOption(); } }} style={hasSubmitted && fieldType === "dropdown" && options.length === 0 ? { borderColor: 'red' } : {}} />
              <button type="button" onClick={addOption}>Add option</button>
            </div>
          </div>
        </section>
      )}

      {fieldType === "text" && (
        <section className="field-editor-section">
          <div className="field-editor-section-title"><span>02</span><div><h3>Format validation</h3><p>Choose an optional pattern to keep incoming text consistent.</p></div></div>
          <div className="schema-regex-grid">
            {REGEX_OPTIONS.map((option) => (
              <label className={`schema-regex-option${regexMode === option.value ? " active" : ""}`} key={option.value}>
                <input type="radio" name="regexMode" value={option.value} checked={regexMode === option.value} onChange={() => { setRegexMode(option.value); if (option.regex !== null) setRegex(option.regex); }} />
                <span><strong>{option.label}</strong><small>{option.description}</small></span>
              </label>
            ))}
          </div>
          {regexMode === "custom" && (
            <div className="schema-custom-builder" style={{ marginTop: '24px' }}>
              <div style={{ marginBottom: '24px' }}>
                <h4 style={{ margin: '0 0 12px', fontSize: '14px', color: 'var(--text)' }}>Allowed Characters</h4>
                <div className="schema-builder-options schema-regex-grid">
                  <label className={`schema-regex-option${cbLetters ? " active" : ""}`}>
                    <input type="checkbox" checked={cbLetters} onChange={e => setCbLetters(e.target.checked)} />
                    <span><strong>Letters</strong><small>a-z, A-Z</small></span>
                  </label>
                  <label className={`schema-regex-option${cbNumbers ? " active" : ""}`}>
                    <input type="checkbox" checked={cbNumbers} onChange={e => setCbNumbers(e.target.checked)} />
                    <span><strong>Numbers</strong><small>0-9</small></span>
                  </label>
                  <label className={`schema-regex-option${cbSpaces ? " active" : ""}`}>
                    <input type="checkbox" checked={cbSpaces} onChange={e => setCbSpaces(e.target.checked)} />
                    <span><strong>Spaces</strong><small>Whitespace</small></span>
                  </label>
                </div>
              </div>

              <div style={{ marginBottom: '24px' }}>
                <h4 style={{ margin: '0 0 12px', fontSize: '14px', color: 'var(--text)' }}>Special Characters</h4>
                <div className="schema-builder-options schema-regex-grid">
                  <label className={`schema-regex-option${cbHyphen ? " active" : ""}`}>
                    <input type="checkbox" checked={cbHyphen} onChange={e => setCbHyphen(e.target.checked)} />
                    <span><strong>Hyphen</strong><small><b>-</b></small></span>
                  </label>
                  <label className={`schema-regex-option${cbDot ? " active" : ""}`}>
                    <input type="checkbox" checked={cbDot} onChange={e => setCbDot(e.target.checked)} />
                    <span><strong>Dot</strong><small><b>.</b></small></span>
                  </label>
                  <label className={`schema-regex-option${cbComma ? " active" : ""}`}>
                    <input type="checkbox" checked={cbComma} onChange={e => setCbComma(e.target.checked)} />
                    <span><strong>Comma</strong><small><b>,</b></small></span>
                  </label>
                  <label className={`schema-regex-option${cbApostrophe ? " active" : ""}`}>
                    <input type="checkbox" checked={cbApostrophe} onChange={e => setCbApostrophe(e.target.checked)} />
                    <span><strong>Apostrophe</strong><small><b>'</b></small></span>
                  </label>
                  <label className={`schema-regex-option${cbParentheses ? " active" : ""}`}>
                    <input type="checkbox" checked={cbParentheses} onChange={e => setCbParentheses(e.target.checked)} />
                    <span><strong>Parentheses</strong><small><b>( )</b></small></span>
                  </label>
                  <label className={`schema-regex-option${cbUnderscore ? " active" : ""}`}>
                    <input type="checkbox" checked={cbUnderscore} onChange={e => setCbUnderscore(e.target.checked)} />
                    <span><strong>Underscore</strong><small><b>_</b></small></span>
                  </label>
                  <label className={`schema-regex-option${cbSlash ? " active" : ""}`}>
                    <input type="checkbox" checked={cbSlash} onChange={e => setCbSlash(e.target.checked)} />
                    <span><strong>Slash</strong><small><b>/</b></small></span>
                  </label>
                </div>
              </div>

              <div className="form-row">
                <label htmlFor="schema-custom-other">Other characters</label>
                <input id="schema-custom-other" type="text" value={otherChars} onChange={e => setOtherChars(e.target.value)} placeholder="e.g. % $ !" />
              </div>
            </div>
          )}
        </section>
      )}

      {(fieldType === "text" || fieldType === "dropdown") && (
        <section className="field-editor-section advanced-section">
          <button type="button" className="schema-advanced-toggle" onClick={() => setShowAdvanced((visible) => !visible)} aria-expanded={showAdvanced}>
            <span><strong>Advanced settings</strong><small>Length, casing, and uniqueness rules</small></span><span aria-hidden="true">{showAdvanced ? "−" : "+"}</span>
          </button>
          {showAdvanced && (
            <div className="schema-advanced-grid">
              {fieldType === "text" && <div className="form-row"><label htmlFor="schema-max-length">Maximum length</label><input id="schema-max-length" type="number" min="1" value={maxLength} onChange={(event) => setMaxLength(event.target.value)} placeholder={regexMode === "numbers" ? "12" : regexMode === "letters" || regexMode === "alphanumeric" ? "255" : regexMode === "email" ? "25" : "Example: 50"} /></div>}
              {fieldType === "text" && <label className="schema-switch-card"><span><strong>Force uppercase</strong><small>Normalize text before saving.</small></span><input type="checkbox" checked={uppercase} onChange={(event) => setUppercase(event.target.checked)} /></label>}
              <label className="schema-switch-card"><span><strong>Unique value</strong><small>Reject duplicate values.</small></span><input type="checkbox" checked={unique} onChange={(event) => setUnique(event.target.checked)} /></label>
            </div>
          )}
        </section>
      )}

      {error && <div className="form-error">{error}</div>}
      <div className="form-actions field-editor-actions">
        <button type="submit" disabled={saving}>{saving ? "Saving..." : field ? "Save changes" : "Add field"}</button>
        <button type="button" className="secondary" onClick={onCancel} disabled={saving}>Cancel</button>
      </div>
    </form>
  );
}
