import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../auth/useAuth";

const TITLE_MAP: Record<string, string> = {
  "/": "Home",
  "/projects": "Projects",
  "/projects/new": "New Project",
  "/profile": "Profile",
  "/user": "Users",
};

function resolveTitle(pathname: string): string {
  if (TITLE_MAP[pathname]) return TITLE_MAP[pathname];
  if (pathname.startsWith("/projects/")) return "Project";
  return "Home";
}

const Header = () => {
  const { pathname } = useLocation();
  const { state } = useAuth();

  const user = state.user;
  const title = resolveTitle(pathname);
  const initial = user?.username?.charAt(0).toUpperCase() ?? "U";

  return (
    <header className="shell__header">
      <h1 className="header__title">{title}</h1>

      <Link to="/profile" className="header__user" style={{ textDecoration: "none" }}>
        <span className="header__avatar">{initial}</span>
        <span className="header__username">{user?.username ?? "User"}</span>
      </Link>
    </header>
  );
};

export default Header;
