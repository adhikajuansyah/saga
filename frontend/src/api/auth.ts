import { apiClient } from "./client";
import type { User } from "../types";

export async function login(username: string, password: string): Promise<string> {
  const form = new URLSearchParams();
  form.append("username", username);
  form.append("password", password);

  const response = await apiClient.post("/auth/login", form, {
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
  });
  return response.data.access_token as string;
}

export async function getCurrentUser(): Promise<User> {
  const response = await apiClient.get("/auth/me");
  return response.data as User;
}
