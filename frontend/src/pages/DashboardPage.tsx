import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { listBusinessCases } from "../api/businessCases";
import { extractErrorMessage } from "../api/errors";
import { useAuth } from "../context/AuthContext";
import type { BusinessCase } from "../types";

function formatRole(role: string | undefined): string {
  if (!role) return "Member";
  return role
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [businessCases, setBusinessCases] = useState<BusinessCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listBusinessCases()
      .then((items) => {
        const sorted = [...items].sort(
          (left, right) => new Date(right.created_at).getTime() - new Date(left.created_at).getTime(),
        );
        setBusinessCases(sorted);
      })
      .catch((err) => setError(extractErrorMessage(err, "Failed to load dashboard")))
      .finally(() => setLoading(false));
  }, []);

  const displayName = user?.username.split("@")[0] || "there";
  const scopeName = user?.division?.name || user?.company?.name || "All organizations";
  const recentCases = businessCases.slice(0, 3);

  return (
    <div className="dashboard-page">
      <section className="dashboard-hero">
        <div className="dashboard-hero-copy">
          <p className="dashboard-eyebrow">Saga mapping workspace</p>
          <h1>Welcome, {displayName}.</h1>
          <p>
            Turn business context into structured mapping data that is ready for
            Big Data processing, the DWH, and consistent Tableau reporting.
          </p>
          <div className="dashboard-actions">
            <Link className="dashboard-primary-action" to="/mapping-workspaces">
              Open mapping workspaces <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
        <div className="dashboard-hero-mark" aria-hidden="true">
          <img src="/saga-logo.svg" alt="" />
          <span className="dashboard-orbit dashboard-orbit-one" />
          <span className="dashboard-orbit dashboard-orbit-two" />
        </div>
      </section>

      <section className="dashboard-summary" aria-label="Workspace summary">
        <article className="dashboard-stat">
          <span className="dashboard-stat-label">Mapping workspaces</span>
          <strong>{loading ? "—" : businessCases.length}</strong>
          <span>Available in your scope</span>
        </article>
        <article className="dashboard-stat">
          <span className="dashboard-stat-label">Current scope</span>
          <strong className="dashboard-stat-text">{scopeName}</strong>
          <span>Data access boundary</span>
        </article>
        <article className="dashboard-stat">
          <span className="dashboard-stat-label">Your access</span>
          <strong className="dashboard-stat-text">{formatRole(user?.role)}</strong>
          <span>Role-based permissions</span>
        </article>
      </section>

      {error && <div className="dashboard-error" role="alert">{error}</div>}

      <div className="dashboard-grid">
        <section className="dashboard-section" id="mapping-flow">
          <div className="dashboard-section-heading">
            <div>
              <p className="dashboard-section-kicker">One connected flow</p>
              <h2>From user context to trusted reporting</h2>
            </div>
          </div>

          <div className="mapping-flow">
            <article className="mapping-flow-step">
              <span className="mapping-flow-number">01</span>
              <div className="mapping-flow-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="M5 4h14v16H5zM8 8h8M8 12h8M8 16h5" />
                </svg>
              </div>
              <h3>Business input</h3>
              <p>Users define mapping values and descriptions in language they understand.</p>
            </article>
            <article className="mapping-flow-step">
              <span className="mapping-flow-number">02</span>
              <div className="mapping-flow-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="M4 7h10M10 3l4 4-4 4M20 17H10m4-4-4 4 4 4" />
                </svg>
              </div>
              <h3>Big Data pipeline</h3>
              <p>The data team processes structured mappings into governed DWH datasets.</p>
            </article>
            <article className="mapping-flow-step">
              <span className="mapping-flow-number">03</span>
              <div className="mapping-flow-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="M4 19V9m6 10V5m6 14v-7m4 7H2" />
                </svg>
              </div>
              <h3>DWH &amp; Tableau</h3>
              <p>Reports show consistent names and descriptions aligned with user intent.</p>
            </article>
          </div>
        </section>

        <aside className="dashboard-recent">
          <div className="dashboard-section-heading">
            <div>
              <p className="dashboard-section-kicker">Quick access</p>
              <h2>Recent mappings</h2>
            </div>
            <Link to="/mapping-workspaces">View all</Link>
          </div>

          <div className="dashboard-recent-list">
            {loading && <p className="dashboard-empty">Loading mapping workspaces...</p>}
            {!loading && recentCases.length === 0 && (
              <p className="dashboard-empty">No mapping workspace is available yet.</p>
            )}
            {recentCases.map((businessCase) => (
              <Link className="dashboard-recent-item" to={`/mapping-workspaces/${businessCase.slug}`} key={businessCase.id}>
                <span className="dashboard-recent-icon" aria-hidden="true">
                  {businessCase.name.charAt(0).toUpperCase()}
                </span>
                <span>
                  <strong>{businessCase.name}</strong>
                  <small>{businessCase.description || "Mapping workspace"}</small>
                </span>
                <span className="dashboard-recent-arrow" aria-hidden="true">→</span>
              </Link>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
