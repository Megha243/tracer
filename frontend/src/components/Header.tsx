import { useLocation } from "react-router-dom";
import { useAuth } from "../auth/useAuth";

/**
 * Top header bar shown across every authenticated page.
 * Wireframe: page title on left, user avatar + name on right.
 */

const TITLE_MAP: Record<string, string> = {
  "/": "Home",
  "/projects": "Projects",
  "/projects/new": "Create Project",
  "/profile": "Profile",
};

function resolveTitle(pathname: string): string {
  if (TITLE_MAP[pathname]) return TITLE_MAP[pathname];
  if (pathname.startsWith("/projects/")) return "Project Issues";
  return "Home";
}

const Header = () => {
  const { pathname } = useLocation();
  const { state } = useAuth();

  const user = state.user;
  const title = resolveTitle(pathname);
  const initial = user?.username?.charAt(0).toUpperCase() ?? "U";

  return (
    <header className="appHeader">
      <h1 className="appHeader__title">{title}</h1>

      <div className="appHeader__right">
        <div className="appHeader__user">
          <span className="appHeader__avatar">{initial}</span>
          <span className="appHeader__userName">{user?.username ?? "User"}</span>
        </div>
      </div>
    </header>
  );
};

export default Header;
