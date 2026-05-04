import { NavLink, useNavigate } from "react-router-dom";

import { authApi } from "../api";
import { useAuth } from "../auth/useAuth";
import { useToast } from "./toast";

type SideNavItem = {
  to: string;
  label: string;
};

type SideNavProps = {
  theme: "light" | "dark";
  onToggleTheme: () => void;
};

const NAV: SideNavItem[] = [
  { to: "/", label: "Home" },
  { to: "/projects", label: "Projects" },
  { to: "/profile", label: "Profile" },
];

const SideNav = ({ theme, onToggleTheme }: SideNavProps) => {
  const { state, setAnonymous } = useAuth();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const loading = state.status === "loading";

  const onLogout = async () => {
    await authApi.logoutAndInvalidateSession();
    setAnonymous();
    addToast("info", "You have been logged out.");
  };

  return (
    <aside className="snav" aria-label="Primary">
      <div
        className="snav__brand"
        onClick={() => navigate("/")}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === "Enter") navigate("/"); }}
        style={{ cursor: "pointer" }}
      >
        <div className="snav__mark" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M3 8l4 4 6-8" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </div>
        <div className="snav__brandText">
          <div className="snav__name">Tracer</div>
          <div className="snav__tag">Issue Tracker</div>
        </div>
      </div>

      <nav className="snav__nav">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              isActive ? "snav__link snav__link--active" : "snav__link"
            }
            end={item.to === "/"}
          >
            <span className="snav__dot" aria-hidden="true" />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="snav__footer">
        <button
          type="button"
          className="snav__themeToggle"
          onClick={onToggleTheme}
          aria-label={`Switch to ${theme === "light" ? "dark" : "light"} theme`}
        >
          <span className="snav__themeToggleLabel">Theme</span>
          <span className="snav__themeToggleValue">
            {theme === "light" ? "Light" : "Dark"}
          </span>
        </button>

        {loading ? (
          <span className="snav__metaMuted">Checking session...</span>
        ) : (
          <button
            type="button"
            className="snav__metaButton"
            onClick={() => void onLogout()}
            style={{ width: "100%" }}
          >
            Sign out
          </button>
        )}
      </div>
    </aside>
  );
};

export default SideNav;
