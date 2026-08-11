export type UserRole = "superuser" | "company_admin" | "division_admin" | "member";

export interface Company {
  id: number;
  name: string;
  created_at: string;
}

export interface Division {
  id: number;
  company_id: number;
  name: string;
  created_at: string;
}

export interface User {
  id: number;
  username: string;
  role: UserRole;
  company_id: number | null;
  division_id: number | null;
  company?: Company;
  division?: Division;
}

export type FieldType = "text" | "number" | "date" | "dropdown" | "checkbox";

export interface ValidationRule {
  unique?: boolean;
  max_length?: number;
  uppercase?: boolean;
  regex?: string;
}

export interface FieldDefinition {
  id: number;
  business_case_id: number;
  field_name: string;
  field_label: string;
  field_type: FieldType;
  is_required: boolean;
  validation_rule: ValidationRule | null;
  options: string[] | null;
  display_order: number;
}

export interface BusinessCase {
  id: number;
  division_id: number;
  name: string;
  slug: string;
  description: string | null;
  created_at: string;
  company_name?: string;
  division_name?: string;
}

export interface BusinessCaseDetail extends BusinessCase {
  field_definitions: FieldDefinition[];
}

export interface RecordItem {
  id: number;
  business_case_id: number;
  data: Record<string, unknown>;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_by: string | null;
  updated_at: string;
}

export interface RecordPage {
  total: number;
  page: number;
  page_size: number;
  items: RecordItem[];
}

export interface RecordHistoryItem {
  id: number;
  record_id: number;
  action: string;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  changed_by: string | null;
  changed_at: string;
}
