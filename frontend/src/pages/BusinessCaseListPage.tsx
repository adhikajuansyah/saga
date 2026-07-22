import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { createBusinessCase, listBusinessCases } from "../api/businessCases";
import { extractErrorMessage } from "../api/errors";
import type { BusinessCase } from "../types";
import { useAuth } from "../context/AuthContext";

export default function BusinessCaseListPage() {
  const [businessCases, setBusinessCases] = useState<BusinessCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { user } = useAuth();

  function load() {
    setLoading(true);
    listBusinessCases()
      .then(setBusinessCases)
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      await createBusinessCase({ name, slug, description: description || undefined });
      setName("");
      setSlug("");
      setDescription("");
      setShowForm(false);
      load();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to create business case"));
    }
  }

  if (loading) return <div className="page">Loading...</div>;

  return (
    <div className="page">
      <div className="page-header">
        <h1>Business Cases</h1>
        {user?.role === "admin" && (
          <button onClick={() => setShowForm((v) => !v)}>
            {showForm ? "Cancel" : "New Business Case"}
          </button>
        )}
      </div>

      {showForm && (
        <form className="inline-form" onSubmit={handleCreate}>
          <div className="form-row">
            <label>Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="form-row">
            <label>Slug</label>
            <input value={slug} onChange={(e) => setSlug(e.target.value)} required />
          </div>
          <div className="form-row">
            <label>Description</label>
            <input value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          {error && <div className="form-error">{error}</div>}
          <div className="form-actions">
            <button type="submit">Create</button>
          </div>
        </form>
      )}

      <ul className="business-case-list">
        {businessCases.map((bc) => (
          <li key={bc.id}>
            <div>
              <strong>{bc.name}</strong>
              <p>{bc.description}</p>
            </div>
            <div className="bc-links">
              <Link to={`/bu/${bc.slug}`}>Records</Link>
              {user?.role === "admin" && <Link to={`/admin/business-cases/${bc.slug}/schema`}>Edit Schema</Link>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
