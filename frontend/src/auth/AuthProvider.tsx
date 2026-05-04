import {
  useCallback,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import type { User } from "../types/api";

import * as authApi from "./authApi";
import type { AuthContextValue, AuthState } from "./AuthTypes";
import { AuthContext } from "./AuthContext";
import { authStore } from "./authStore";
import { api } from "../api/client";

/**
 * Check if a "logged_in" marker cookie is present.
 * The backend sets this non-httpOnly cookie alongside the auth cookies
 * so the frontend can skip network calls when clearly unauthenticated.
 */
function hasSessionHint(): boolean {
  return document.cookie.includes("logged_in=1");
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: "loading", user: null });

  const setAuthenticated = useCallback((user: User) => {
    authStore.set(true);
    setState({ status: "authenticated", user });
  }, []);

  const setAnonymous = useCallback(() => {
    authStore.clear();
    setState({ status: "anonymous", user: null });
  }, []);

  const refresh = useCallback(async () => {
    // No session marker → skip network calls entirely (avoids console 401s)
    if (!hasSessionHint()) {
      setAnonymous();
      return;
    }
    try {
      // Rotate tokens first so the access cookie is fresh before calling /auth/me.
      // This avoids a 401 on /auth/me when the access token has expired but the
      // refresh token is still valid.
      await api.post("/auth/refresh", null, {
        withCredentials: true,
        skipAuthRefresh: true,
      });
      const user = await authApi.me();
      setAuthenticated(user);
    } catch {
      // Both refresh and me failed — clear the stale hint cookie
      document.cookie = "logged_in=; path=/; max-age=0";
      setAnonymous();
    }
  }, [setAnonymous, setAuthenticated]);

  const value = useMemo<AuthContextValue>(
    () => ({ state, refresh, setAuthenticated, setAnonymous }),
    [refresh, setAnonymous, setAuthenticated, state],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
