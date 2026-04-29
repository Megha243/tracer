import AppRoutes from "./routes/AppRoutes";
import SideNav from "./components/SideNav";
import Header from "./components/Header";
import { AuthProvider } from "./auth/AuthProvider";
import { useAuthInit } from "./auth/useAuthInit";
import { useAuth } from "./auth/useAuth";
import { useTheme } from "./theme/useTheme";

function Shell() {
  const { state } = useAuth();
  const { theme, toggleTheme } = useTheme();

  if (state.status !== "authenticated") {
    return <AppRoutes />;
  }

  return (
    <div className="appShell">
      <SideNav theme={theme} onToggleTheme={toggleTheme} />
      <Header />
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
