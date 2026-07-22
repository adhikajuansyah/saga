import { apiClient } from "./client";
import type { RecordItem, RecordPage } from "../types";

export async function listRecords(
  slug: string,
  page: number,
  pageSize: number,
  search?: string
): Promise<RecordPage> {
  const response = await apiClient.get(`/business-cases/${slug}/records`, {
    params: { page, page_size: pageSize, search: search || undefined },
  });
  return response.data as RecordPage;
}

export async function createRecord(
  slug: string,
  data: Record<string, unknown>
): Promise<RecordItem> {
  const response = await apiClient.post(`/business-cases/${slug}/records`, { data });
  return response.data as RecordItem;
}

export async function updateRecord(
  slug: string,
  recordId: number,
  data: Record<string, unknown>
): Promise<RecordItem> {
  const response = await apiClient.put(`/business-cases/${slug}/records/${recordId}`, { data });
  return response.data as RecordItem;
}

export async function deleteRecord(slug: string, recordId: number): Promise<RecordItem> {
  const response = await apiClient.delete(`/business-cases/${slug}/records/${recordId}`);
  return response.data as RecordItem;
}

export async function exportRecords(slug: string): Promise<Blob> {
  const response = await apiClient.get(`/business-cases/${slug}/export`, {
    responseType: "blob",
  });
  return response.data as Blob;
}
