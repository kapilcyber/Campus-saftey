import { api } from "@/lib/axios";
import type { RetentionPolicy } from "@/types/api.types";

export const listRetentionPolicies = () =>
  api.get<RetentionPolicy[]>("/compliance/retention-policies").then((r) => r.data);

export const updateRetentionPolicy = (resource_type: string, body: { retention_days: number; action: string; is_active: boolean }) =>
  api.put<RetentionPolicy>(`/compliance/retention-policies/${resource_type}`, body).then((r) => r.data);

export const listAccessLogs = () =>
  api.get("/compliance/access-logs").then((r) => r.data);

export const recordConsent = (body: { person_type: string; person_id: string; consent_type: string }) =>
  api.post("/compliance/consent", body).then((r) => r.data);
