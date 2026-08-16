import { apiClient } from "./client";
import type { Company, Division } from "../types";

export interface PaginatedCompanies {
  total: number;
  page: number;
  page_size: number;
  items: Company[];
}

export async function listCompanies(
  page: number = 1,
  pageSize: number = 20,
  search: string = ""
): Promise<PaginatedCompanies> {
  const query = new URLSearchParams({
    page: page.toString(),
    page_size: pageSize.toString(),
  });
  if (search) query.append("search", search);

  const response = await apiClient.get(`/organizations/companies?${query.toString()}`);
  return response.data as PaginatedCompanies;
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

export interface PaginatedDivisions {
  total: number;
  page: number;
  page_size: number;
  items: Division[];
}

export async function listDivisions(
  page: number = 1,
  pageSize: number = 20,
  search: string = ""
): Promise<PaginatedDivisions> {
  const query = new URLSearchParams({
    page: page.toString(),
    page_size: pageSize.toString(),
  });
  if (search) query.append("search", search);

  const response = await apiClient.get(`/organizations/divisions?${query.toString()}`);
  return response.data as PaginatedDivisions;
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
