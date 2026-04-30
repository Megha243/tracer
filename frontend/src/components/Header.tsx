import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/useAuth";

const TITLE_MAP: Record<string, string> = {
  "/": "Home",
  "/projects": "Projects",
  "/projects/new": "New Project",
  "/profile": "Profile",
};

function resolveTitle(pathname: string): string {
  if (TITLE_MAP[pathname]) return TITLE_MAP[pathname];
  if (pathname.startsWith("/projects/")) return "Project";
  return "Home";
}

const Header = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { state } = useAuth();
  const user = state.user;
  const initial = user?.username?.charAt(0).toUpperCase() ?? "U";

  return (
    <header className="shell__header">
      <span className="header__title">{resolveTitle(pathname)}</span>
      <div
        className="header__user"
        onClick={() => navigate("/profile")}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === "Enter") navigate("/profile"); }}
        style={{ cursor: "pointer" }}
      >
        <span className="header__avatar">{initial}</span>
        <span className="header__username">{user?.username ?? "User"}</span>
      </div>
    </header>
  );
};

export default Header;
