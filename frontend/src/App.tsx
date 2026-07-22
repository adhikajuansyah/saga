import { Navigate, Route, Routes, Link, Outlet, useNavigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import LoginPage from "./pages/LoginPage";
import BusinessCaseListPage from "./pages/BusinessCaseListPage";
import BusinessCaseSchemaPage from "./pages/BusinessCaseSchemaPage";
import RecordsPage from "./pages/RecordsPage";
import UsersPage from "./pages/UsersPage";

function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <Link to="/" className="brand">
          hela
        </Link>
        <div className="user-info">
          {user && (
            <>
              {user.role === "admin" && (
                <Link to="/admin/users" style={{ fontSize: 14, color: "var(--text-muted)" }}>
                  Users
                </Link>
              )}
              <span>
                {user.username} ({user.role})
              </span>
              <button onClick={handleLogout}>Logout</button>
            </>
          )}
        </div>
      </header>
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}

function RequireAuth() {
  const { user, loading } = useAuth();
  if (loading) return <div className="page">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  return <Layout />;
}

function RequireAdmin() {
  const { user, loading } = useAuth();
  if (loading) return <div className="page">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== "admin") return <Navigate to="/" replace />;
  return <Outlet />;
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<RequireAuth />}>
          <Route path="/" element={<BusinessCaseListPage />} />
          <Route path="/bu/:slug" element={<RecordsPage />} />
          <Route element={<RequireAdmin />}>
            <Route path="/admin/users" element={<UsersPage />} />
            <Route path="/admin/business-cases/:slug/schema" element={<BusinessCaseSchemaPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}
