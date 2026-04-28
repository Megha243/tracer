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
    try {
      const user = await authApi.me();
      setAuthenticated(user);
    } catch {
      setAnonymous();
    }
  }, [setAnonymous, setAuthenticated]);

  const value = useMemo<AuthContextValue>(
    () => ({ state, refresh, setAuthenticated, setAnonymous }),
    [refresh, setAnonymous, setAuthenticated, state],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
