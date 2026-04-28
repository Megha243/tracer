import SideNav from "./components/SideNav";
import { AuthProvider } from "./auth/AuthProvider";
import { useAuth } from "./auth/useAuth";
import { useAuthInit } from "./auth/useAuthInit";
import AppRoutes from "./routes/AppRoutes";
import { useTheme } from "./theme/useTheme";

function Shell() {
  const { state } = useAuth();
  const { theme, toggleTheme } = useTheme();

  if (state.status === "loading") {
    return <div className="appBoot">Loading...</div>;
  }

  if (state.status !== "authenticated") {
    return <AppRoutes />;
  }

  return (
    <div className="appShell">
      <SideNav
        user={state.user}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
      <div className="appShell__main">
        <AppRoutes />
      </div>
    </div>
  );
}

function Bootstrap() {
  useAuthInit();
  return <Shell />;
}

function App() {
  return (
    <AuthProvider>
      <Bootstrap />
    </AuthProvider>
  );
}

export default App;
