import { useSyncExternalStore } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";

import { tokenStore } from "../api/tokenStore";

const ProtectedRoute = () => {
  const token = useSyncExternalStore(
    tokenStore.subscribe,
    tokenStore.get,
    () => null,
  );
  const location = useLocation();

  if (!token) {
    return (
      <Navigate to="/login" replace state={{ from: location.pathname }} />
    );
  }

  return <Outlet />;
};

export default ProtectedRoute;
