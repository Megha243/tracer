import type { User } from "../types/api";

import { api } from "../api/client";

export async function me(): Promise<User> {
  const { data } = await api.get<User>("/auth/me", { skipAuthRefresh: true });
  return data;
}
