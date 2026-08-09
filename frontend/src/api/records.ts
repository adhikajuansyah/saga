import { apiClient } from "./client";
import type { RecordItem, RecordPage } from "../types";

export async function listRecords(
  slug: string,
  page: number,
  pageSize: number,
  search?: string,
  sortBy?: string,
  sortDir: string = "desc"
): Promise<RecordPage> {
  const response = await apiClient.get(`/mapping-workspaces/${slug}/records`, {
    params: { page, page_size: pageSize, search: search || undefined, sort_by: sortBy || undefined, sort_dir: sortDir },
  });
  return response.data as RecordPage;
}

export async function createRecord(
  slug: string,
  data: Record<string, unknown>
): Promise<RecordItem> {
  const response = await apiClient.post(`/mapping-workspaces/${slug}/records`, { data });
  return response.data as RecordItem;
}

export async function updateRecord(
  slug: string,
  recordId: number,
  data: Record<string, unknown>
): Promise<RecordItem> {
  const response = await apiClient.put(`/mapping-workspaces/${slug}/records/${recordId}`, { data });
  return response.data as RecordItem;
}

export async function deleteRecord(slug: string, recordId: number): Promise<RecordItem> {
  const response = await apiClient.delete(`/mapping-workspaces/${slug}/records/${recordId}`);
  return response.data as RecordItem;
}

export async function exportRecords(slug: string, format: string = "csv"): Promise<Blob> {
  const response = await apiClient.get(`/mapping-workspaces/${slug}/export`, {
    params: { format },
    responseType: "blob",
  });
  return response.data as Blob;
}

export async function importRecords(slug: string, file: File): Promise<{ message: string; count: number }> {
  const formData = new FormData();
  formData.append("file", file);
  
  const response = await apiClient.post(`/mapping-workspaces/${slug}/records/import`, formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });
  return response.data;
}

export async function getRecordHistory(slug: string, recordId: number) {
  const response = await apiClient.get(`/mapping-workspaces/${slug}/records/${recordId}/history`);
  return response.data;
}
