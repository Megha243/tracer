import type { User } from "../types/api";

export type AuthState =
  | { status: "loading"; user: null }
  | { status: "authenticated"; user: User }
  | { status: "anonymous"; user: null };

export type AuthContextValue = {
  state: AuthState;
  refresh: () => Promise<void>;
  setAuthenticated: (user: User) => void;
  setAnonymous: () => void;
};
