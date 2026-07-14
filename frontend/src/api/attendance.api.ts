import { api } from "@/lib/axios";
import type { AttendanceEvent } from "@/types/api.types";

export interface AttendanceFilters {
  zone_id?: string;
  event_date?: string;
  date_from?: string;
  date_to?: string;
  status?: string;
  department?: string;
  class_name?: string;
  section?: string;
  search?: string;
  person_type?: string;
  skip?: number;
  limit?: number;
}

export const listSessions = (filters?: AttendanceFilters) =>
  api.get<AttendanceEvent[]>("/attendance/sessions", { params: filters }).then((r) => r.data);

export const studentHistory = (studentId: string, skip = 0, limit = 50) =>
  api.get<AttendanceEvent[]>(`/attendance/student/${studentId}/history`, { params: { skip, limit } }).then((r) => r.data);

export const exportAttendance = (filters?: AttendanceFilters) =>
  api.get("/attendance/export", { params: filters, responseType: "blob" }).then((r) => r.data);

export const manualAttendance = (body: {
  person_id: string;
  person_type: string;
  zone_id: string;
  status?: string;
  notes?: string;
}) => api.post<AttendanceEvent>("/attendance/manual", body).then((r) => r.data);
