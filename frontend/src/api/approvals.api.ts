import { api } from "@/lib/axios";
import type { ApprovalRequest } from "@/types/api.types";

export const listApprovals = (status = "pending", entity_type?: string) =>
  api.get<ApprovalRequest[]>("/approvals", { params: { status, entity_type } }).then((r) => r.data);

export const approveRequest = (id: string, notes?: string) =>
  api.put<ApprovalRequest>(`/approvals/${id}/approve`, { notes }).then((r) => r.data);

export const rejectRequest = (id: string, notes?: string) =>
  api.put<ApprovalRequest>(`/approvals/${id}/reject`, { notes }).then((r) => r.data);
