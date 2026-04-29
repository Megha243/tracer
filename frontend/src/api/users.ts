import type { User } from "../types/api";
import { api } from "./client";

export async function listUsers(): Promise<User[]> {
  const { data } = await api.get<User[]>("/users");
  return data;
}
