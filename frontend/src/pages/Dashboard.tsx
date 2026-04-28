import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";

import { authApi, tokenStore } from "../api";

const Dashboard = () => {
  const navigate = useNavigate();

  useEffect(() => {
    if (!tokenStore.get()) {
      navigate("/login", { replace: true });
    }
  }, [navigate]);

  const onLogout = async () => {
    await authApi.logoutAndInvalidateSession();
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
