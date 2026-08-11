import { useState, type ReactNode } from "react";
import { Navigate, Route, Routes, Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import ProfileModal from "./components/ProfileModal";
import { AuthProvider, useAuth } from "./context/AuthContext";
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import BusinessCaseListPage from "./pages/BusinessCaseListPage";
import BusinessCaseSchemaPage from "./pages/BusinessCaseSchemaPage";
import RecordsPage from "./pages/RecordsPage";
import UsersPage from "./pages/UsersPage";
import CompaniesPage from "./pages/CompaniesPage";
import DivisionsPage from "./pages/DivisionsPage";

type SidebarIconName = "home" | "mapping" | "users" | "companies" | "divisions" | "logout" | "collapse";

function SidebarIcon({ name }: { name: SidebarIconName }) {
  const paths: Record<SidebarIconName, ReactNode> = {
    home: <path d="m3 11 9-8 9 8M5 10v10h14V10M9 20v-6h6v6" />,
    mapping: <path d="M4 5h7v6H4zM13 13h7v6h-7zM11 8h3a3 3 0 0 1 3 3v2M7.5 15v2a2 2 0 0 0 2 2H13" />,
    users: <path d="M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM16 11a4 4 0 0 1 0-8M22 20v-2a4 4 0 0 0-3-3.87" />,
    companies: <path d="M4 21V4h11v17M15 9h5v12M8 8h3M8 12h3M8 16h3M2 21h20" />,
    divisions: <path d="M12 3v6M6 21v-5h12v5M4 9h16v7H4zM8 12h8" />,
    logout: <path d="M10 17l5-5-5-5M15 12H3M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5" />,
    collapse: <path d="m15 18-6-6 6-6M21 12H9" />,
  };

  return (
    <svg className="sidebar-icon" viewBox="0 0 24 24" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    const saved = localStorage.getItem("saga_sidebar_collapsed");
    return saved === null ? true : saved === "true";
  });
  const [showProfileModal, setShowProfileModal] = useState(false);

  function toggleSidebar() {
    setSidebarCollapsed((collapsed) => {
      const nextValue = !collapsed;
      localStorage.setItem("saga_sidebar_collapsed", String(nextValue));
      return nextValue;
    });
  }

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <div className="app-shell">
      <aside className={`app-sidebar${sidebarCollapsed ? " collapsed" : ""}`}>
        <div className="sidebar-header">
          <Link to="/" className="brand" aria-label="Saga home">
            <img className="brand-logo" src="/saga-logo.svg" alt="" aria-hidden="true" />
            <span className="sidebar-label">Saga</span>
          </Link>
          <button
            type="button"
            className="sidebar-toggle"
            onClick={toggleSidebar}
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            data-label={sidebarCollapsed ? "Expand menu" : "Collapse menu"}
          >
            <SidebarIcon name="collapse" />
          </button>
        </div>

        {user && (
          <>
            <nav className="sidebar-nav" aria-label="Main navigation">
              <span className="sidebar-group-label">Workspace</span>
              <NavLink to="/" end className={({ isActive }) => `nav-link${isActive ? " active" : ""}`} data-label="Home">
                <SidebarIcon name="home" />
                <span className="sidebar-label">Home</span>
              </NavLink>
              <NavLink to="/mapping-workspaces" className={({ isActive }) => `nav-link${isActive ? " active" : ""}`} data-label="Mapping Workspaces">
                <SidebarIcon name="mapping" />
                <span className="sidebar-label">Mapping Workspaces</span>
              </NavLink>

              {["superuser", "company_admin", "division_admin"].includes(user.role) && (
                <>
                  <span className="sidebar-group-label sidebar-admin-label">Administration</span>
                  <NavLink to="/admin/users" className={({ isActive }) => `nav-link${isActive ? " active" : ""}`} data-label="Users">
                    <SidebarIcon name="users" />
                    <span className="sidebar-label">Users</span>
                  </NavLink>
                </>
              )}
              {user.role === "superuser" && (
                <NavLink to="/admin/companies" className={({ isActive }) => `nav-link${isActive ? " active" : ""}`} data-label="Companies">
                  <SidebarIcon name="companies" />
                  <span className="sidebar-label">Companies</span>
                </NavLink>
              )}
              {["superuser", "company_admin"].includes(user.role) && (
                <NavLink to="/admin/divisions" className={({ isActive }) => `nav-link${isActive ? " active" : ""}`} data-label="Divisions">
                  <SidebarIcon name="divisions" />
                  <span className="sidebar-label">Divisions</span>
                </NavLink>
              )}
            </nav>

            <div className="sidebar-footer">
              <div 
                className="sidebar-user" 
                data-label={user.username} 
                onClick={() => setShowProfileModal(true)}
                role="button"
                tabIndex={0}
                style={{ cursor: "pointer" }}
              >
                <span className="sidebar-avatar">{user.username.charAt(0).toUpperCase()}</span>
                <span className="sidebar-user-copy sidebar-label">
                  <strong>{user.username}</strong>
                  <small>{user.role.replaceAll("_", " ")}</small>
                </span>
              </div>
              <button className="sidebar-logout" type="button" onClick={handleLogout} data-label="Logout">
                <SidebarIcon name="logout" />
                <span className="sidebar-label">Logout</span>
              </button>
            </div>
            {showProfileModal && <ProfileModal user={user} onClose={() => setShowProfileModal(false)} />}
          </>
        )}
      </aside>

      <div className="app-stage">
        <main className="app-main">
          <Outlet />
        </main>
      </div>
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
          <Route path="/" element={<DashboardPage />} />
          <Route path="/mapping-workspaces" element={<BusinessCaseListPage />} />
          <Route path="/mapping-workspaces/:slug" element={<RecordsPage />} />
          <Route element={<RequireSuperuser />}>
            <Route path="/admin/companies" element={<CompaniesPage />} />
          </Route>
          <Route element={<RequireCompanyAdmin />}>
            <Route path="/admin/divisions" element={<DivisionsPage />} />
          </Route>
          <Route element={<RequireDivisionAdmin />}>
            <Route path="/admin/users" element={<UsersPage />} />
            <Route path="/admin/mapping-workspaces/:slug/schema" element={<BusinessCaseSchemaPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}
