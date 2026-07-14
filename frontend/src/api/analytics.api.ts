import { api } from "@/lib/axios";
import type { CrowdZone, HealthStatus } from "@/types/api.types";

export const crowdAnalytics = () =>
  api.get<CrowdZone[]>("/analytics/crowd").then((r) => r.data);
export const attendanceSummary = () =>
  api.get<{ by_status: Record<string, number>; total_students: number }>(
    "/analytics/attendance-summary"
  ).then((r) => r.data);
export const attendanceTrend = (days = 7) =>
  api.get<{ date: string; present: number }[]>("/analytics/attendance-trend", { params: { days } }).then((r) => r.data);
export const healthCheck = () => api.get<HealthStatus>("/health").then((r) => r.data);
