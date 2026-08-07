import { apiClient } from "./client";
import type { Company, Division } from "../types";

export async function listCompanies(): Promise<Company[]> {
  const response = await apiClient.get("/organizations/companies");
  return response.data;
}

export async function createCompany(data: { name: string }): Promise<Company> {
  const response = await apiClient.post("/organizations/companies", data);
  return response.data;
}

export async function updateCompany(id: number, data: { name: string }): Promise<Company> {
  const response = await apiClient.patch(`/organizations/companies/${id}`, data);
  return response.data;
}

export async function deleteCompany(id: number): Promise<void> {
  await apiClient.delete(`/organizations/companies/${id}`);
}

export async function listDivisions(): Promise<Division[]> {
  const response = await apiClient.get("/organizations/divisions");
  return response.data;
}

export async function createDivision(data: { name: string; company_id: number }): Promise<Division> {
  const response = await apiClient.post("/organizations/divisions", data);
  return response.data;
}

export async function updateDivision(id: number, data: { name: string }): Promise<Division> {
  const response = await apiClient.patch(`/organizations/divisions/${id}`, data);
  return response.data;
}

export async function deleteDivision(id: number): Promise<void> {
  await apiClient.delete(`/organizations/divisions/${id}`);
}
