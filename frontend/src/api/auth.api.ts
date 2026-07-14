import { api } from "@/lib/axios";
import type { User } from "@/types/api.types";

export async function login(username: string, password: string) {
  const { data } = await api.post<{ access_token: string }>("/auth/login", { username, password });
  return data;
}

export async function me() {
  const { data } = await api.get<User>("/auth/me");
  return data;
}
