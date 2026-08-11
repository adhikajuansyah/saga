import { apiClient } from "./client";
import type { User, UserRole } from "../types";

export interface PermissionItem {
  id: number;
  business_case_id: number;
}

export async function listUsers(): Promise<User[]> {
  const response = await apiClient.get("/users");
  return response.data as User[];
}

export async function createUser(payload: {
  username: string;
  password: string;
  role: UserRole;
  company_id?: number;
  division_id?: number;
}): Promise<User> {
  const response = await apiClient.post("/users", payload);
  return response.data as User;
}

export async function updateUser(
  userId: number,
  payload: { username?: string; role?: UserRole; password?: string; company_id?: number; division_id?: number }
): Promise<User> {
  const response = await apiClient.put(`/users/${userId}`, payload);
  return response.data as User;
}

export async function deleteUser(userId: number): Promise<void> {
  await apiClient.delete(`/users/${userId}`);
}

export async function getUserPermissions(userId: number): Promise<PermissionItem[]> {
  const response = await apiClient.get(`/users/${userId}/permissions`);
  return response.data as PermissionItem[];
}

export async function grantPermission(userId: number, businessCaseId: number): Promise<PermissionItem> {
  const response = await apiClient.post(`/users/${userId}/permissions/${businessCaseId}`);
  return response.data as PermissionItem;
}

export async function revokePermission(userId: number, businessCaseId: number): Promise<void> {
  await apiClient.delete(`/users/${userId}/permissions/${businessCaseId}`);
}
