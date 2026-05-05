import { Navigate, Outlet } from "react-router-dom";

import { useAuth } from "./useAuth";
import { PageSpinner } from "../components/Spinner";

/**
 * Wrapper for public auth routes (login, register, etc.).
 * If the user is already authenticated, redirect to the dashboard.
 */
export function RedirectIfAuth() {
  const { state } = useAuth();

  if (state.status === "loading") {
    return <PageSpinner />;
  }

  if (state.status === "authenticated") {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
