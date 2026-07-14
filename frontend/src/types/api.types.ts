export type UserRole = "admin" | "security" | "faculty";

export interface User {
  id: string;
  username: string;
  role: UserRole;
  email?: string;
}

export interface Student {
  id: string;
  roll_number: string;
  enrollment_number?: string;
  full_name: string;
  department?: string;
  class_name?: string;
  branch?: string;
  course?: string;
  semester?: string;
  section?: string;
  building?: string;
  email?: string;
  photo_url?: string;
  is_active: boolean;
  enrolled_at?: string;
}

export interface Staff {
  id: string;
  employee_id: string;
  full_name: string;
  department?: string;
  role?: string;
  is_active: boolean;
}

export interface Visitor {
  id: string;
  full_name: string;
  purpose?: string;
  host_name?: string;
  host_staff_id?: string;
  department?: string;
  mobile?: string;
  email?: string;
  gov_id_type?: string;
  gov_id_number?: string;
  photo_url?: string;
  verification_status?: string;
  approval_status?: string;
  visit_status?: string;
  status: string;
  checkin_at?: string;
  checkout_at?: string;
  expected_checkout_at?: string;
  badge_expires_at?: string;
  created_at?: string;
}

export interface Camera {
  id: string;
  external_id: string;
  name: string;
  rtsp_url: string;
  camera_type?: string;
  building?: string;
  floor?: string;
  location_name?: string;
  zone_id?: string;
  room_id?: string;
  enabled_modules?: string[];
  fps_target: number;
  status: string;
  approval_status?: string;
  is_active?: boolean;
  last_seen_at?: string;
  frame_rate?: number;
  consecutive_failures?: number;
}

export interface Zone {
  id: string;
  external_id: string;
  name: string;
  zone_type: string;
  max_occupancy: number;
  is_restricted: boolean;
}

export interface Room {
  id: string;
  name: string;
  category: string;
  building?: string;
  floor?: string;
  capacity: number;
  status: string;
  zone_id?: string;
  layout_config?: RoomLayoutConfig;
  created_at?: string;
}

export interface RoomLayoutConfig {
  template?: string;
  layout_type: string;
  front?: string;
  rows: number;
  cols: number;
  aisles: number[];
  blocked: string[];
  seat_labels: string[];
  benches_per_row?: number;
  sides?: { top: number; bottom: number; left: number; right: number };
}

export interface RoomLayoutSeat {
  label: string;
  row: string;
  col: number;
  status: "available" | "booked" | "blocked" | "selected";
  seat_type?: "desk" | "pc" | "chair" | "seat";
}

export interface RoomLayout {
  room_id: string;
  room_name: string;
  capacity: number;
  template: string;
  layout_type: string;
  front: string;
  rows: number;
  cols: number;
  aisles: number[];
  benches_per_row?: number;
  sides?: { top: number; bottom: number; left: number; right: number };
  date: string;
  start_time: string;
  end_time: string;
  seats: RoomLayoutSeat[];
  available_count: number;
  booked_count: number;
}

export interface Meeting {
  id: string;
  title: string;
  purpose?: string;
  host_staff_id?: string;
  department?: string;
  room_id?: string;
  date: string;
  start_time: string;
  end_time: string;
  status: string;
  seat_labels?: string[];
  created_at?: string;
}

export interface AttendanceEvent {
  id: string;
  person_id: string;
  person_type: string;
  zone_id?: string;
  camera_id?: string;
  status: string;
  confidence?: number;
  method?: string;
  verification_status?: string;
  time_in?: string;
  time_out?: string;
  duration_minutes?: number;
  building?: string;
  location_name?: string;
  event_at: string;
  notes?: string;
  person_name?: string;
  roll_number?: string;
  enrollment_number?: string;
  department?: string;
  class_name?: string;
  section?: string;
  photo_url?: string;
  camera_name?: string;
  zone_name?: string;
}

export interface Alert {
  id: string;
  alert_type: string;
  severity: string;
  message: string;
  status: string;
  camera_id?: string;
  zone_id?: string;
  created_at: string;
  metadata_json?: Record<string, unknown>;
}

export interface Incident {
  id: string;
  alert_id?: string;
  title: string;
  description?: string;
  status: string;
  created_at: string;
  resolved_at?: string;
}

export interface ApprovalRequest {
  id: string;
  entity_type: string;
  entity_id: string;
  status: string;
  requested_by?: string;
  reviewed_by?: string;
  reviewed_at?: string;
  notes?: string;
  metadata_json?: Record<string, unknown>;
  created_at?: string;
}

export interface Notification {
  id: string;
  type: string;
  title: string;
  body?: string;
  entity_type?: string;
  entity_id?: string;
  read_at?: string;
  created_at: string;
}

export interface LibraryVisit {
  id: string;
  student_id: string;
  entry_time: string;
  exit_time?: string;
  duration_minutes?: number;
  student_name?: string;
  roll_number?: string;
}

export interface RetentionPolicy {
  id: string;
  resource_type: string;
  retention_days: number;
  action: string;
  is_active: boolean;
}

export interface CrowdZone {
  zone_id: string;
  zone_name: string;
  current_count: number;
  max_occupancy: number;
}

export interface HealthStatus {
  status: string;
  database: string;
  redis: string;
  yolo: string;
  deepface: string;
  pipeline_detection: boolean;
  pipeline_face: boolean;
  pipeline_alerts: boolean;
}

export interface AttendanceKpis {
  present: number;
  absent: number;
  late: number;
  total_students: number;
}

export interface VisitorKpis {
  active: number;
  pending_approvals: number;
  inside_campus: number;
}

export interface RoomKpis {
  available: number;
  occupied: number;
  ongoing_meetings: number;
  upcoming_meetings: number;
}

export interface CameraKpis {
  active: number;
  offline: number;
  degraded: number;
  total: number;
}

export interface SecurityKpis {
  active_alerts: number;
  crowd_alerts: number;
  fire_alerts: number;
  unknown_faces: number;
  restricted_violations: number;
}
