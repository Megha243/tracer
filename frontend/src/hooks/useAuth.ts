import { useEffect, useState } from "react";

import { authApi, tokenStore } from "../api";
import type { User } from "../types/api";

type AuthState = {
  user: User | null;
  loading: boolean;
};

export function useAuth(): AuthState {
  const [state, setState] = useState<AuthState>({ user: null, loading: true });

  useEffect(() => {
    let alive = true;

    async function load(): Promise<void> {
      try {
        if (!tokenStore.get()) {
          if (!alive) return;
          setState({ user: null, loading: false });
          return;
        }
        const user = await authApi.me();
        if (!alive) return;
        setState({ user, loading: false });
      } catch {
        if (!alive) return;
        setState({ user: null, loading: false });
      }
    }

    const unsub = tokenStore.subscribe(() => {
      setState((s) => ({ ...s, loading: true }));
      void load();
    });

    void load();

    return () => {
      alive = false;
      unsub();
    };
  }, []);

  return state;
}
