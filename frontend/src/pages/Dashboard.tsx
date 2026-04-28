import { Link, useNavigate } from "react-router-dom";

import { authApi } from "../api";
import { useAuth } from "../auth/useAuth";

const Dashboard = () => {
  const navigate = useNavigate();
  const { setAnonymous } = useAuth();

  const onLogout = async () => {
    await authApi.logoutAndInvalidateSession();
    setAnonymous();
    navigate("/login", { replace: true });
  };

  return (
    <main style={{ padding: 24 }}>
      <h1>Dashboard</h1>
      <p>
        <Link to="/issues">Go to issues</Link>
      </p>
      <button type="button" onClick={onLogout}>
        Logout
      </button>
    </main>
  );
};

export default Dashboard;
