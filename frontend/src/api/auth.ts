import { api } from "./client";
import type { LoginResponse, PublicUser } from "@/types/api";

export async function loginRequest(email: string, password: string): Promise<LoginResponse> {
  const { data } = await api.post<LoginResponse>("/auth/login", { email, password });
  return data;
}

export async function registerRequest(
  name: string,
  email: string,
  password: string,
): Promise<LoginResponse> {
  const { data } = await api.post<LoginResponse>("/auth/register", { name, email, password });
  return data;
}

export async function fetchMe(): Promise<PublicUser> {
  const { data } = await api.get<PublicUser>("/auth/me");
  return data;
}
