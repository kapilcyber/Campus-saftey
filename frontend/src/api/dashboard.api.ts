import { api } from "@/lib/axios";
import type {
  AttendanceKpis,
  CameraKpis,
  RoomKpis,
  SecurityKpis,
  VisitorKpis,
} from "@/types/api.types";

export const attendanceKpis = () => api.get<AttendanceKpis>("/dashboard/attendance-kpis").then((r) => r.data);
export const visitorKpis = () => api.get<VisitorKpis>("/dashboard/visitor-kpis").then((r) => r.data);
export const roomKpis = () => api.get<RoomKpis>("/dashboard/room-kpis").then((r) => r.data);
export const cameraKpis = () => api.get<CameraKpis>("/dashboard/camera-kpis").then((r) => r.data);
export const securityKpis = () => api.get<SecurityKpis>("/dashboard/security-kpis").then((r) => r.data);
