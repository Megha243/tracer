import { NavLink, useNavigate } from "react-router-dom";

import { authApi } from "../api";
import { useAuth } from "../auth/useAuth";
import type { User } from "../types/api";

type SideNavItem = {
  to: string;
  label: string;
};

type SideNavProps = {
  user: User;
  theme: "light" | "dark";
  onToggleTheme: () => void;
};

const NAV: SideNavItem[] = [
  { to: "/", label: "Dashboard" },
  { to: "/issues", label: "Issues" },
  { to: "/issues/create", label: "New issue" },
];

const SideNav = ({ user, theme, onToggleTheme }: SideNavProps) => {
  const navigate = useNavigate();
  const { setAnonymous } = useAuth();

  async function onLogout() {
    await authApi.logoutRemote();
    setAnonymous();
    navigate("/login", { replace: true });
  }

  return (
    <aside className="snav" aria-label="Primary">
      <div className="snav__brand">
        <div className="snav__mark" aria-hidden="true" />
        <div className="snav__brandText">
          <div className="snav__name">Tracer</div>
          <div className="snav__tag">Issue tracker</div>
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
        <div className="snav__identity">
          <span className="snav__identityName">{user.username}</span>
          <span className="snav__identityEmail">{user.email}</span>
        </div>
        <NavLink to="/profile" className="snav__metaLink">
          Profile
        </NavLink>
        <span className="snav__sep" aria-hidden="true">
          ·
        </span>
        <button
          type="button"
          className="snav__metaButton"
          onClick={() => void onLogout()}
        >
          Logout
        </button>
      </div>
    </aside>
  );
};

export default SideNav;
