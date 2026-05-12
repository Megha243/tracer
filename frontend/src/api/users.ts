import type { User, UserWithProjects } from "../types/api";
import { api } from "./client";

export async function listUsers(): Promise<User[]> {
  const { data } = await api.get<User[]>("/users");
  return data;
}

export async function listUsersWithProjects(): Promise<UserWithProjects[]> {
  const { data } = await api.get<UserWithProjects[]>("/users/with-projects");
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

export interface CheckEmailsResponse {
  valid: string[];
  invalid: string[];
}

export async function checkEmails(emails: string[]): Promise<CheckEmailsResponse> {
  const { data } = await api.post<CheckEmailsResponse>("/users/check-emails", { emails });
  return data;
}
