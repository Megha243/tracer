import AppRoutes from "./routes/AppRoutes";
import SideNav from "./components/SideNav";
import Header from "./components/Header";
import { AuthProvider } from "./auth/AuthProvider";
import { useAuthInit } from "./auth/useAuthInit";
import { useAuth } from "./auth/useAuth";
import { useTheme } from "./theme/useTheme";
import { ToastProvider } from "./components/toast";

function Shell() {
  const { state } = useAuth();
  const { theme, toggleTheme } = useTheme();

  if (state.status !== "authenticated") {
    return <AppRoutes />;
  }

  return (
    <div className="shell">
      <SideNav theme={theme} onToggleTheme={toggleTheme} />
      <Header />
      <main className="shell__main">
        <AppRoutes />
      </main>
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
      <ToastProvider>
        <Bootstrap />
      </ToastProvider>
    </AuthProvider>
  );
}

export default App;
