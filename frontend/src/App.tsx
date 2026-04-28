import AppRoutes from "./routes/AppRoutes";

import { AuthProvider } from "./auth/AuthProvider";
import { useAuthInit } from "./auth/useAuthInit";

function Bootstrap() {
  useAuthInit();
  return <AppRoutes />;
}

function App() {
  return (
    <AuthProvider>
      <Bootstrap />
    </AuthProvider>
  );
}

export default App;
