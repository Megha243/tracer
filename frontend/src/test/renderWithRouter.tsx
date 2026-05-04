import { useEffect, type ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import type { MemoryRouterProps } from "react-router-dom";
import { render } from "@testing-library/react";
import type { RenderOptions } from "@testing-library/react";
/* eslint-disable react-refresh/only-export-components */

import { AuthProvider } from "../auth/AuthProvider";
import { useAuth } from "../auth/useAuth";
import { ToastProvider } from "../components/toast";
import type { User } from "../types/api";

interface RenderWithRouterOptions
  extends Omit<RenderOptions, "wrapper"> {
  initialEntries?: MemoryRouterProps["initialEntries"];
  authStatus?: "loading" | "anonymous" | "authenticated";
}

const TEST_USER: User = {
  id: "550e8400-e29b-41d4-a716-446655440000",
  email: "test@example.com",
  username: "tester",
  is_active: true,
  is_verified: true,
  role: "dev",
  created_at: "2026-04-24T00:00:00Z",
};

const AuthSeed = ({
  authStatus,
}: {
  authStatus: RenderWithRouterOptions["authStatus"];
}) => {
  const { setAnonymous, setAuthenticated } = useAuth();

  useEffect(() => {
    if (authStatus === "authenticated") {
      setAuthenticated(TEST_USER);
      return;
    }

    if (authStatus === "anonymous") {
      setAnonymous();
    }
  }, [authStatus, setAnonymous, setAuthenticated]);

  return null;
};

export function renderWithRouter(
  ui: ReactNode,
  {
    initialEntries = ["/"],
    authStatus = "anonymous",
    ...renderOptions
  }: RenderWithRouterOptions = {},
) {
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <AuthProvider>
        <ToastProvider>
          <MemoryRouter initialEntries={initialEntries}>
            <AuthSeed authStatus={authStatus} />
            {children}
          </MemoryRouter>
        </ToastProvider>
      </AuthProvider>
    );
  }

  return render(ui, { wrapper: Wrapper, ...renderOptions });
}
