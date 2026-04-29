import { NavLink } from "react-router-dom";

import { authApi } from "../api";
import { useAuth } from "../auth/useAuth";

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

  const loading = state.status === "loading";

  const onLogout = async () => {
    await authApi.logoutAndInvalidateSession();
    setAnonymous();
  };

  return (
    <aside className="snav" aria-label="Primary">
      <div className="snav__brand">
        <div className="snav__mark" aria-hidden="true" />
        <div className="snav__brandText">
          <div className="snav__name">ProjectApp</div>
          <div className="snav__tag">Tracer</div>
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

      <div className="snav__footer">
        {loading ? (
          <span className="snav__metaMuted">Checking session...</span>
        ) : (
          <button
            type="button"
            className="snav__metaButton"
            onClick={() => void onLogout()}
            style={{ width: "100%" }}
          >
            Logout
          </button>
        )}
      </div>
    </aside>
  );
};

export default SideNav;
