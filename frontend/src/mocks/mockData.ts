import type { Alert, AttendanceEvent, Camera, CrowdZone, Incident, Student, Staff, Visitor } from "@/types/api.types";

const now = new Date();
const ago = (mins: number) => new Date(now.getTime() - mins * 60000).toISOString();

export const mockStudents: Student[] = Array.from({ length: 8 }, (_, i) => ({
  id: `s-${i + 1}`,
  roll_number: `CS2024${100 + i}`,
  full_name: `Student ${i + 1}`,
  department: "Computer Science",
  is_active: true,
}));

export const mockStaff: Staff[] = Array.from({ length: 4 }, (_, i) => ({
  id: `st-${i + 1}`,
  employee_id: `EMP${200 + i}`,
  full_name: `Staff ${i + 1}`,
  department: "Security",
  role: "guard",
  is_active: true,
}));

export const mockVisitors: Visitor[] = Array.from({ length: 8 }, (_, i) => ({
  id: `v-${i + 1}`,
  full_name: `Visitor ${i + 1}`,
  purpose: "Meeting",
  host_name: "Admin",
  status: "active",
  checkin_at: ago(30 + i * 10),
  badge_expires_at: ago(-60 + i * 5),
}));

export const mockCameras: Camera[] = [
  { id: "1", external_id: "cam-01", name: "Main Gate", rtsp_url: "", fps_target: 2, status: "online" },
  { id: "2", external_id: "cam-02", name: "Library", rtsp_url: "", fps_target: 2, status: "online" },
  { id: "3", external_id: "cam-03", name: "Cafeteria", rtsp_url: "", fps_target: 2, status: "offline" },
  { id: "4", external_id: "cam-04", name: "Parking", rtsp_url: "", fps_target: 2, status: "online" },
  { id: "5", external_id: "cam_pc_webcam", name: "PC Webcam (Test)", rtsp_url: "0", fps_target: 2, status: "online" },
];

export const mockAlerts: Alert[] = [
  { id: "a1", alert_type: "unknown_face", severity: "high", message: "Unknown face at Main Gate", status: "open", created_at: ago(2) },
  { id: "a2", alert_type: "fire", severity: "critical", message: "Fire detected in Lab Block", status: "open", created_at: ago(5) },
  { id: "a3", alert_type: "smoke", severity: "critical", message: "Smoke in Cafeteria", status: "open", created_at: ago(8) },
  { id: "a4", alert_type: "restricted_zone", severity: "medium", message: "Unauthorized entry Server Room", status: "open", created_at: ago(15) },
  { id: "a5", alert_type: "crowd", severity: "medium", message: "Crowd threshold exceeded", status: "acknowledged", created_at: ago(30) },
  { id: "a6", alert_type: "unknown_face", severity: "high", message: "Unknown face Library", status: "open", created_at: ago(45) },
  { id: "a7", alert_type: "fire", severity: "low", message: "Heat anomaly detected", status: "open", created_at: ago(120) },
  { id: "a8", alert_type: "restricted_zone", severity: "high", message: "After-hours access attempt", status: "open", created_at: ago(180) },
];

export const mockIncidents: Incident[] = [
  { id: "i1", alert_id: "a2", title: "Fire Alert - Lab Block", status: "open", created_at: ago(5) },
  { id: "i2", alert_id: "a1", title: "Unknown Person - Gate", status: "assigned", created_at: ago(30) },
  { id: "i3", title: "Routine patrol note", status: "resolved", created_at: ago(200), resolved_at: ago(100) },
];

export const mockAttendance: AttendanceEvent[] = Array.from({ length: 50 }, (_, i) => ({
  id: `att-${i}`,
  person_id: `s-${(i % 8) + 1}`,
  person_type: "student",
  zone_id: "zone-1",
  status: i % 5 === 0 ? "absent" : "present",
  event_at: ago(i * 15),
}));

export const mockCrowd: CrowdZone[] = [
  { zone_id: "z1", zone_name: "Main Hall", current_count: 85, max_occupancy: 100 },
  { zone_id: "z2", zone_name: "Library", current_count: 42, max_occupancy: 50 },
  { zone_id: "z3", zone_name: "Cafeteria", current_count: 120, max_occupancy: 80 },
  { zone_id: "z4", zone_name: "Sports Complex", current_count: 30, max_occupancy: 200 },
];

export const attendanceTrendData = Array.from({ length: 7 }, (_, i) => ({
  day: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i],
  present: 180 + Math.floor(Math.random() * 40),
  absent: 10 + Math.floor(Math.random() * 15),
}));

export const crowdTrendData = Array.from({ length: 7 }, (_, i) => ({
  day: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i],
  occupancy: 60 + Math.floor(Math.random() * 30),
}));

export function withDemoFallback<T>(data: T, fallback: T, demoMode: boolean): T {
  if (demoMode) return fallback;
  if (Array.isArray(data) && data.length === 0) return fallback;
  return data;
}
