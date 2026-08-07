import { Navigate, Route, Routes, Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import LoginPage from "./pages/LoginPage";
import BusinessCaseListPage from "./pages/BusinessCaseListPage";
import BusinessCaseSchemaPage from "./pages/BusinessCaseSchemaPage";
import RecordsPage from "./pages/RecordsPage";
import UsersPage from "./pages/UsersPage";
import CompaniesPage from "./pages/CompaniesPage";
import DivisionsPage from "./pages/DivisionsPage";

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
        {user && (
          <>
            <nav className="main-nav">
              {["superuser", "company_admin", "division_admin"].includes(user.role) && (
                <NavLink to="/admin/users" className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}>
                  Users
                </NavLink>
              )}
              {user.role === "superuser" && (
                <NavLink to="/admin/companies" className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}>
                  Companies
                </NavLink>
              )}
              {["superuser", "company_admin"].includes(user.role) && (
                <NavLink to="/admin/divisions" className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}>
                  Divisions
                </NavLink>
              )}
            </nav>
            <div className="user-info">
              <span className="username">{user.username}</span>
              <span className={`role-badge role-${user.role}`}>{user.role.replace("_", " ")}</span>
              <button className="secondary" onClick={handleLogout}>Logout</button>
            </div>
          </>
        )}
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

function RequireSuperuser() {
  const { user, loading } = useAuth();
  if (loading) return <div className="page">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== "superuser") return <Navigate to="/" replace />;
  return <Outlet />;
}

function RequireCompanyAdmin() {
  const { user, loading } = useAuth();
  if (loading) return <div className="page">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (!["superuser", "company_admin"].includes(user.role)) return <Navigate to="/" replace />;
  return <Outlet />;
}

function RequireDivisionAdmin() {
  const { user, loading } = useAuth();
  if (loading) return <div className="page">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (!["superuser", "company_admin", "division_admin"].includes(user.role)) return <Navigate to="/" replace />;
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
          <Route element={<RequireSuperuser />}>
            <Route path="/admin/companies" element={<CompaniesPage />} />
          </Route>
          <Route element={<RequireCompanyAdmin />}>
            <Route path="/admin/divisions" element={<DivisionsPage />} />
          </Route>
          <Route element={<RequireDivisionAdmin />}>
            <Route path="/admin/users" element={<UsersPage />} />
            <Route path="/admin/business-cases/:slug/schema" element={<BusinessCaseSchemaPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}
