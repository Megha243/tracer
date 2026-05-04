import type {
  LoginRequest,
  RegisterRequest,
  TokenPair,
  User,
} from "../types/api";
import { authStore } from "../auth/authStore";
import { api } from "./client";

export async function register(payload: RegisterRequest): Promise<User> {
  const { data } = await api.post<User>("/auth/register", payload, {
    skipAuthRefresh: true,
  });
  return data;
}

export async function me(): Promise<User> {
  const { data } = await api.get<User>("/auth/me", { skipAuthRefresh: true });
  return data;
}

export async function login(payload: LoginRequest): Promise<string> {
  const body = new URLSearchParams();
  body.set("username", payload.email);
  body.set("password", payload.password);

  const { data } = await api.post<{ access_token: string }>("/auth/login", body, {
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    skipAuthRefresh: true,
  });
  return data.access_token;
}

export function logout(): void {
  // Deprecated: use logoutAndInvalidateSession
}

export async function logoutAndInvalidateSession(): Promise<void> {
  try {
    // Backend supports logout via refresh cookie or body; we use cookie path.
    await api.post("/auth/logout", null, { withCredentials: true });
  } catch {
    // Ignore server errors: we still clear local auth state.
  } finally {
    authStore.clear();
  }
}

export const logoutRemote = logoutAndInvalidateSession;

export async function forgotPassword(email: string): Promise<void> {
  await api.post("/auth/forgot-password", { email });
}

export async function resetPassword(
  token: string,
  new_password: string,
): Promise<void> {
  await api.post("/auth/reset-password", { token, new_password });
}

export async function verifyEmail(token: string): Promise<TokenPair> {
  const { data } = await api.post<TokenPair>("/auth/verify-email", { token });
  return data;
}

export async function resendVerification(email: string): Promise<void> {
  await api.post("/auth/resend-verification", { email });
}

export async function updateProfile(data: { username: string }): Promise<User> {
  const { data: user } = await api.patch<User>("/auth/me", data);
  return user;
}
