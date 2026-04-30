import { NavLink, useNavigate } from "react-router-dom";
import { authApi } from "../api";
import { useAuth } from "../auth/useAuth";

type Props = {
  theme: "light" | "dark";
  onToggleTheme: () => void;
};

const SideNav = ({ theme, onToggleTheme }: Props) => {
  const { state, setAnonymous } = useAuth();
  const navigate = useNavigate();
  const loading = state.status === "loading";

  const onLogout = async () => {
    await authApi.logoutAndInvalidateSession();
    setAnonymous();
  };

  return (
    <aside className="shell__sidebar">
      <div className="sidebar">
        <div className="sidebar__brand" onClick={() => navigate("/")} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter") navigate("/"); }} style={{ cursor: "pointer" }}>
          <div className="sidebar__logo">
            <svg viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M3 8.5l3.5 3.5L13 5" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <span className="sidebar__app-name">Tracer</span>
        </div>

        <nav className="sidebar__nav">
          <NavLink
            to="/"
            end
            className={({ isActive }) => `sidebar__link${isActive ? " sidebar__link--active" : ""}`}
          >
            <span className="sidebar__link-icon">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 6l6-4 6 4v7a1 1 0 01-1 1H3a1 1 0 01-1-1V6z"/>
                <path d="M6 14V8h4v6"/>
              </svg>
            </span>
            Home
          </NavLink>
          <NavLink
            to="/projects"
            className={({ isActive }) => `sidebar__link${isActive ? " sidebar__link--active" : ""}`}
          >
            <span className="sidebar__link-icon">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="2" width="5" height="5" rx="1"/>
                <rect x="9" y="2" width="5" height="5" rx="1"/>
                <rect x="2" y="9" width="5" height="5" rx="1"/>
                <rect x="9" y="9" width="5" height="5" rx="1"/>
              </svg>
            </span>
            Projects
          </NavLink>
          <NavLink
            to="/profile"
            className={({ isActive }) => `sidebar__link${isActive ? " sidebar__link--active" : ""}`}
          >
            <span className="sidebar__link-icon">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="8" cy="5" r="3"/>
                <path d="M2 14c0-2.5 2.5-4.5 6-4.5s6 2 6 4.5"/>
              </svg>
            </span>
            Profile
          </NavLink>
        </nav>

        <div className="sidebar__spacer" />

        <div className="sidebar__footer">
          <button type="button" className="sidebar__btn" onClick={onToggleTheme}>
            <span>{theme === "light" ? "Dark mode" : "Light mode"}</span>
            <span style={{ fontSize: 11, color: "var(--c-text-muted)" }}>
              {theme === "light" ? "Off" : "On"}
            </span>
          </button>
          {loading ? (
            <span style={{ padding: "7px 10px", fontSize: 12, color: "var(--c-text-muted)" }}>
              Loading...
            </span>
          ) : (
            <button
              type="button"
              className="sidebar__btn sidebar__btn--danger"
              onClick={() => void onLogout()}
            >
              Sign out
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};

export default SideNav;
