import { apiClient } from "./client";
import type { BusinessCase, BusinessCaseDetail, FieldDefinition } from "../types";

export async function listBusinessCases(): Promise<BusinessCase[]> {
  const response = await apiClient.get("/mapping-workspaces");
  return response.data as BusinessCase[];
}

export async function getBusinessCase(slug: string): Promise<BusinessCaseDetail> {
  const response = await apiClient.get(`/mapping-workspaces/${slug}`);
  return response.data as BusinessCaseDetail;
}

export async function createBusinessCase(payload: {
  name: string;
  slug: string;
  division_id: number;
  description?: string;
}): Promise<BusinessCase> {
  const response = await apiClient.post("/mapping-workspaces", payload);
  return response.data as BusinessCase;
}

export async function createFieldDefinition(
  slug: string,
  payload: Omit<FieldDefinition, "id" | "business_case_id">
): Promise<FieldDefinition> {
  const response = await apiClient.post(`/mapping-workspaces/${slug}/fields`, payload);
  return response.data as FieldDefinition;
}

export async function updateFieldDefinition(
  slug: string,
  fieldId: number,
  payload: Partial<Omit<FieldDefinition, "id" | "business_case_id">>
): Promise<FieldDefinition> {
  const response = await apiClient.put(`/mapping-workspaces/${slug}/fields/${fieldId}`, payload);
  return response.data as FieldDefinition;
}

export async function deleteFieldDefinition(slug: string, fieldId: number): Promise<void> {
  await apiClient.delete(`/mapping-workspaces/${slug}/fields/${fieldId}`);
}
