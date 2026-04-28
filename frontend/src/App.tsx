import AppRoutes from "./routes/AppRoutes";
import SideNav from "./components/SideNav";
import { useAuth } from "./hooks/useAuth";

function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return <AppRoutes />;
  }

  if (!user) {
    return <AppRoutes />;
  }

  return (
    <div className="appShell">
      <SideNav />
      <div className="appShell__main">
        <AppRoutes />
      </div>
    </div>
  );
}

export default App;
