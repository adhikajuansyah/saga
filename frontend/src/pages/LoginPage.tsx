import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(username, password);
      navigate("/");
    } catch {
      setError("Invalid username or password");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-aurora login-aurora-one" aria-hidden="true" />
      <div className="login-aurora login-aurora-two" aria-hidden="true" />
      <div className="login-mountains login-mountains-back" aria-hidden="true" />
      <div className="login-mountains login-mountains-front" aria-hidden="true" />

      <section className="login-shell">
        <aside className="login-story">
          <div className="login-brand-lockup">
            <div className="saga-mark" aria-hidden="true">
              <img src="/saga-logo.svg" alt="" />
            </div>
            <div>
              <span className="login-brand-name">Saga</span>
              <span className="login-brand-meta">Business mapping hub</span>
            </div>
          </div>

          <div className="login-story-copy">
            <p className="login-eyebrow">From business meaning to trusted insight</p>
            <h1>Map once. Understand everywhere.</h1>
            <p>
              Capture mapping data from business users in one structured workspace,
              ready for Big Data processing into the DWH and consistent reporting in Tableau.
            </p>
          </div>

          <div className="login-values" aria-label="Saga principles">
            <span>Business-defined</span>
            <span>DWH-ready</span>
            <span>Report-consistent</span>
          </div>

          <p className="login-story-footnote">Connecting user context, data pipelines, and analytics.</p>
        </aside>

        <main className="login-panel">
          <form className="login-form" onSubmit={handleSubmit}>
            <div className="login-form-heading">
              <p className="login-kicker">Secure workspace</p>
              <h2>Welcome back</h2>
              <p>Sign in to manage the mappings that power your data and reports.</p>
            </div>

            <div className="login-field">
              <label htmlFor="login-username">Username</label>
              <div className="login-input-wrap">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7 8a7 7 0 0 0-14 0" />
                </svg>
                <input
                  id="login-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter your username"
                  autoComplete="username"
                  autoFocus
                  required
                />
              </div>
            </div>

            <div className="login-field">
              <label htmlFor="login-password">Password</label>
              <div className="login-input-wrap">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="5" y="10" width="14" height="10" rx="2" />
                  <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                </svg>
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            {error && <div className="login-error" role="alert">{error}</div>}

            <button className="login-submit" type="submit" disabled={submitting}>
              <span>{submitting ? "Signing in..." : "Enter Saga"}</span>
              {!submitting && <span aria-hidden="true">→</span>}
            </button>

            <p className="login-access-note">
              Mapping input for Big Data · DWH · Tableau
            </p>
          </form>
        </main>
      </section>
    </div>
  );
}
