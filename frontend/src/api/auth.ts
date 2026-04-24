import type {
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  User,
} from "../types/api";
import { api } from "./client";
import { tokenStore } from "./tokenStore";

export async function register(payload: RegisterRequest): Promise<User> {
  const { data } = await api.post<User>("/auth/register", payload);
  return data;
}

export async function login(payload: LoginRequest): Promise<string> {
  const { data } = await api.post<LoginResponse>("/auth/login", payload);
  tokenStore.set(data.access);
  return data.access;
}

export function logout(): void {
  tokenStore.clear();
}
