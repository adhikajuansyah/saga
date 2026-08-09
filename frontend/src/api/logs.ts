import { apiClient } from "./client";

export interface SystemLog {
  id: number;
  entity_type: string;
  entity_id: number;
  action: string;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  changed_by: string | null;
  changed_at: string;
}

export async function getSystemLogs(entityType: string, entityId: number): Promise<SystemLog[]> {
  const response = await apiClient.get(`/system-logs/${entityType}/${entityId}`);
  return response.data;
}
