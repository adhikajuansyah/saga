import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { createBusinessCase, listBusinessCases } from "../api/businessCases";
import { extractErrorMessage } from "../api/errors";
import { listDivisions } from "../api/organizations";
import type { BusinessCase, Division } from "../types";
import { useAuth } from "../context/AuthContext";

function toSlug(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function WorkspaceIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 5h7v6H4zM13 13h7v6h-7zM11 8h3a3 3 0 0 1 3 3v2M7.5 15v2a2 2 0 0 0 2 2H13" />
    </svg>
  );
}

export default function BusinessCaseListPage() {
  const [businessCases, setBusinessCases] = useState<BusinessCase[]>([]);
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState("");
  const [divisionId, setDivisionId] = useState<number | "">("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const { user } = useAuth();

  const canCreate = Boolean(user && ["superuser", "company_admin", "division_admin"].includes(user.role));

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const cases = await listBusinessCases();
      setBusinessCases(cases);
      if (canCreate) {
        const availableDivisions = await listDivisions(1, 1000);
        setDivisions(availableDivisions.items);
        if (user?.division_id) setDivisionId(user.division_id);
        else if (availableDivisions.items.length > 0) setDivisionId((current) => current || availableDivisions.items[0].id);
      }
    } catch (loadError) {
      setError(extractErrorMessage(loadError, "Failed to load Mapping Workspaces"));
    } finally {
      setLoading(false);
    }
  }, [canCreate, user]);

  useEffect(() => {
    load();
  }, [load]);

  const filteredBusinessCases = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    if (!keyword) return businessCases;
    return businessCases.filter((businessCase) =>
      [businessCase.name, businessCase.slug, businessCase.description || ""].some((value) => value.toLowerCase().includes(keyword)),
    );
  }, [businessCases, search]);

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    if (!divisionId) {
      setError("Division is required");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await createBusinessCase({ name: name.trim(), slug: slug.trim(), description: description.trim() || undefined, division_id: Number(divisionId) });
      setName("");
      setSlug("");
      setSlugTouched(false);
      setDescription("");
      setShowForm(false);
      await load();
    } catch (createError) {
      setError(extractErrorMessage(createError, "Failed to create Mapping Workspace"));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <div className="page records-loading"><span className="loading-ring" />Loading Mapping Workspaces...</div>;

  return (
    <div className="page workspaces-page">
      <section className="workspaces-hero">
        <div>
          <p className="workspaces-eyebrow">Saga data catalog</p>
          <h1>Mapping Workspaces</h1>
          <p>Manage business datasets and prepare consistent mapping structures for Big Data, DWH, and reporting.</p>
        </div>
        <div className="workspaces-total"><strong>{businessCases.length}</strong><span>Active workspaces</span></div>
      </section>

      <section className="workspaces-toolbar">
        <div className="workspaces-search">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
          <input type="search" aria-label="Search Mapping Workspaces" placeholder="Search by name, slug, or description..." value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>
        {canCreate && (
          <button type="button" className={`workspace-new-button${showForm ? " is-close" : ""}`} onClick={() => setShowForm((visible) => !visible)}>
            {showForm ? (
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12" /></svg>
            ) : (
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
            )}
            {showForm ? "Close form" : "New Mapping Workspace"}
          </button>
        )}
      </section>

      {showForm && (
        <section className="workspace-create-panel">
          <div className="workspace-create-heading">
            <div><span>New workspace</span><h2>Create Mapping Workspace</h2></div>
            <p>Define its identity first. Field mapping can be configured from Edit Schema after creation.</p>
          </div>
          <form className="workspace-create-form" onSubmit={handleCreate}>
            {["superuser", "company_admin"].includes(user?.role || "") && (
              <div className="form-row">
                <label htmlFor="workspace-division">Division</label>
                <select id="workspace-division" value={divisionId} onChange={(event) => setDivisionId(Number(event.target.value))} required>
                  {divisions.map((division) => <option key={division.id} value={division.id}>{division.name}</option>)}
                </select>
              </div>
            )}
            <div className="form-row">
              <label htmlFor="workspace-name">Workspace name</label>
              <input id="workspace-name" value={name} onChange={(event) => { const value = event.target.value; setName(value); if (!slugTouched) setSlug(toSlug(value)); }} placeholder="Example: Customer Master" required />
            </div>
            <div className="form-row">
              <label htmlFor="workspace-slug">URL slug</label>
              <div className="slug-input"><span>/mapping-workspaces/</span><input id="workspace-slug" value={slug} onChange={(event) => { setSlugTouched(true); setSlug(toSlug(event.target.value)); }} placeholder="customer-master" required /></div>
            </div>
            <div className="form-row workspace-description-field">
              <label htmlFor="workspace-description">Description <small>Optional</small></label>
              <textarea id="workspace-description" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Explain what this dataset is used for..." rows={3} />
            </div>
            {error && <div className="form-error workspace-form-error">{error}</div>}
            <div className="form-actions workspace-form-actions">
              <button type="submit" disabled={submitting}>{submitting ? "Creating..." : "Create Mapping Workspace"}</button>
              <button type="button" className="secondary" disabled={submitting} onClick={() => setShowForm(false)}>Cancel</button>
            </div>
          </form>
        </section>
      )}

      {!showForm && error && <div className="records-inline-error" role="alert"><span>{error}</span><button type="button" onClick={load}>Try again</button></div>}

      <div className="workspaces-section-heading">
        <div><p>Data catalog</p><h2>Available Mapping Workspaces</h2></div>
        <span>{filteredBusinessCases.length} shown</span>
      </div>

      {filteredBusinessCases.length > 0 ? (
        <div className="workspace-grid">
          {filteredBusinessCases.map((businessCase) => (
            <article className="workspace-card" key={businessCase.id}>
              <div className="workspace-card-top">
                <span className="workspace-card-icon"><WorkspaceIcon /></span>
                <span className="workspace-card-slug">{businessCase.slug}</span>
                {businessCase.company_name && businessCase.division_name && (
                  <div className="workspace-card-ownership-group" style={{ marginLeft: "auto", display: "flex", gap: "6px", flexWrap: "wrap", justifyContent: "flex-end", maxWidth: "50%" }}>
                    <span className="workspace-card-ownership" style={{ fontSize: "11px", backgroundColor: "var(--surface)", color: "var(--text-muted)", padding: "2px 6px", borderRadius: "4px", border: "1px solid var(--border)", fontWeight: 500, whiteSpace: "nowrap" }}>
                      {businessCase.company_name}
                    </span>
                    <span className="workspace-card-ownership" style={{ fontSize: "11px", backgroundColor: "var(--surface)", color: "var(--text-muted)", padding: "2px 6px", borderRadius: "4px", border: "1px solid var(--border)", fontWeight: 500, whiteSpace: "nowrap" }}>
                      {businessCase.division_name}
                    </span>
                  </div>
                )}
              </div>
              <div className="workspace-card-copy">
                <h3>{businessCase.name}</h3>
                <p>{businessCase.description || "No description has been added for this Mapping Workspace."}</p>
              </div>
              <div className="workspace-card-meta">
                <span>Created {new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(businessCase.created_at))}</span>
              </div>
              <div className="workspace-card-actions">
                <Link className="workspace-open-link" to={`/mapping-workspaces/${businessCase.slug}`}>Open records <span aria-hidden="true">→</span></Link>
                {canCreate && <Link className="workspace-schema-link" to={`/admin/mapping-workspaces/${businessCase.slug}/schema`}>Edit schema</Link>}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="workspaces-empty">
          <span className="workspace-card-icon"><WorkspaceIcon /></span>
          <h3>{search ? "No matching workspaces" : "No Mapping Workspaces yet"}</h3>
          <p>{search ? "Try another search keyword." : "Create the first Mapping Workspace to begin defining a schema."}</p>
        </div>
      )}
    </div>
  );
}
