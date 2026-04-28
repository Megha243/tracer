import { NavLink } from "react-router-dom";

import { authApi } from "../api";
import { useAuth } from "../auth/useAuth";

type SideNavItem = {
  to: string;
  label: string;
};

const NAV: SideNavItem[] = [
  { to: "/", label: "Dashboard" },
  { to: "/issues", label: "Issues" },
  { to: "/issues/create", label: "New issue" },
];

const SideNav = () => {
  const { state, setAnonymous } = useAuth();

  const user = state.user;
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

      <div className="snav__footer">
        {loading ? (
          <span className="snav__metaMuted">Checking session…</span>
        ) : user ? (
          <>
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
          </>
        ) : (
          <>
            <NavLink to="/login" className="snav__metaLink">
              Login
            </NavLink>
            <span className="snav__sep" aria-hidden="true">
              ·
            </span>
            <NavLink to="/register" className="snav__metaLink">
              Register
            </NavLink>
          </>
        )}
      </div>
    </aside>
  );
};

export default SideNav;
