import { api } from "@/lib/axios";
import type { Alert, Incident } from "@/types/api.types";

export const listAlerts = (status?: string) =>
  api.get<Alert[]>("/alerts", { params: { status } }).then((r) => r.data);
export const acknowledgeAlert = (id: string) =>
  api.put<Alert>(`/alerts/${id}/acknowledge`).then((r) => r.data);
export const listIncidents = (status?: string) =>
  api.get<Incident[]>("/incidents", { params: { status } }).then((r) => r.data);
export const createIncident = (body: Partial<Incident>) =>
  api.post<Incident>("/incidents", body).then((r) => r.data);
export const resolveIncident = (id: string, notes?: string) =>
  api.post<Incident>(`/incidents/${id}/resolve`, null, { params: { notes } }).then((r) => r.data);
