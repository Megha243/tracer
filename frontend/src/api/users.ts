import type { User } from "../types/api";
import { api } from "./client";

export async function listUsers(): Promise<User[]> {
  const { data } = await api.get<User[]>("/users");
  return data;
}

export async function getMe(): Promise<User> {
  const { data } = await api.get<User>("/users/me");
  return data;
}

export interface UpdateProfileRequest {
  username?: string;
}

export async function updateProfile(payload: UpdateProfileRequest): Promise<User> {
  const { data } = await api.patch<User>("/users/me", payload);
  return data;
}

export interface ChangePasswordRequest {
  current_password: string;
  new_password: string;
}

export async function changePassword(payload: ChangePasswordRequest): Promise<void> {
  await api.post("/users/me/change-password", payload);
}
