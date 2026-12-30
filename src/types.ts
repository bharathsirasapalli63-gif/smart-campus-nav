export type Lang = 'en' | 'te' | 'hi';
export type GateId = 'main' | 'back';
export type RoleView = 'language' | 'role_select' | 'qr_hub' | 'parent' | 'student' | 'faculty' | 'management';

export interface Building {
  id: string;
  code: string;
  name: string;
  subtitle?: string;
  category: string;
  x: number;
  y: number;
  width: number;
  height: number;
  total_floors: number;
  color_hex: string;
  entrance_node_id: string | null;
  is_active: number;
}

export interface Floor {
  id: string;
  building_id: string;
  floor_number: number;
  label: string;
}

export interface Department {
  id: string;
  code: string;
  name: string;
  hod_name?: string;
  email?: string;
}

export interface Room {
  id: string;
  building_id: string;
  floor_id: string;
  room_code: string;
  name: string;
  room_type: string;
  department_id: string | null;
  description: string | null;
  capacity: number | null;
  x: number;
  y: number;
  width: number;
  height: number;
  side_hint: string;
  node_id: string | null;
  is_quick_destination: number;
  quick_category: string | null;
  building_name?: string;
  building_code?: string;
  floor_number?: number;
  floor_label?: string;
  department_code?: string | null;
  department_name?: string | null;
  faculty_names?: string[];
}

export interface NavNode {
  id: string;
  building_id: string | null;
  floor_id: string | null;
  label: string;
  node_type: string;
  x: number;
  y: number;
  z: number;
  building_name?: string | null;
  floor_number?: number | null;
  floor_label?: string | null;
}

export interface NavEdge {
  id: string;
  from_node_id: string;
  to_node_id: string;
  path_type: string;
  label: string | null;
  distance: number;
  accessible: number;
  status: 'available' | 'blocked' | 'temporarily_unavailable';
  status_note: string | null;
  direction_hint: string | null;
  from_label?: string;
  to_label?: string;
}

export interface RouteStep {
  index: number;
  kind: 'start' | 'walk' | 'enter' | 'staircase' | 'lift' | 'turn' | 'arrive';
  nodeId: string;
  floorNumber: number;
  buildingId: string | null;
  buildingName: string;
  key: string;
  params: Record<string, string>;
  fallbackText: string;
}

export interface RouteResult {
  ok: boolean;
  error?: string;
  startGate?: GateId;
  startGateLabel?: string;
  destination?: Room;
  distanceMeters?: number;
  estimatedMinutes?: number;
  verticalMode?: 'lift' | 'staircase' | 'ground';
  nodes?: NavNode[];
  edges?: NavEdge[];
  steps?: RouteStep[];
  alternative?: {
    distanceMeters: number;
    estimatedMinutes: number;
    verticalMode: 'lift' | 'staircase';
    nodes: NavNode[];
    edges: NavEdge[];
    steps: RouteStep[];
  } | null;
  blockedPathsNotice?: Array<{ id: string; label: string; status: string; status_note: string | null }>;
  floorSummary?: string;
}

export interface StaffDirectoryEntry {
  id: string;
  full_name: string;
  designation: string;
  department_code: string | null;
  department_name: string | null;
  staffroom_id: string | null;
  staffroom_code: string | null;
  staffroom_name: string | null;
  building_name: string | null;
  floor_label: string | null;
}

export interface Helpline {
  id: string;
  office_key: string;
  official_name: string;
  phone: string;
  location_text: string;
  room_id: string | null;
  hours: string;
  is_emergency: number;
  sort_order?: number;
}

export interface CampusSection {
  id: string;
  department_code: string;
  section_number: string;
  section_label: string;
  year_label?: string;
  room_code: string;
  building_name: string;
  floor_label: string;
  map2d_place_id: string;
  map3d_target?: string;
  aliases?: string;
}

export interface CampusData {
  buildings: Building[];
  floors: Floor[];
  departments: Department[];
  rooms: Room[];
  nodes: NavNode[];
  edges: NavEdge[];
  staffDirectory: StaffDirectoryEntry[];
  helplines: Helpline[];
  sections?: CampusSection[];
}

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  full_name: string;
  role: 'faculty' | 'management';
  designation: string | null;
  employee_code: string | null;
  department_id: string | null;
  department_name?: string | null;
  department_code?: string | null;
  staffroom_id?: string | null;
  staffroom_code?: string | null;
  staffroom_name?: string | null;
  permissions: string;
  is_active: number;
  created_at?: string;
}

export interface TimetableRow {
  id: string;
  faculty_id: string;
  day_of_week: string;
  period_number: number;
  start_time: string;
  end_time: string;
  subject: string;
  class_section: string;
  room_id: string;
  room_code: string;
  room_name: string;
  building_name: string;
  floor_label: string;
}

export interface AllocationRow {
  id: string;
  faculty_id: string;
  room_id: string;
  allocation_type: string;
  academic_term: string;
  notes: string | null;
  room_code: string;
  room_name: string;
  room_type: string;
  capacity: number;
  building_name: string;
  floor_label: string;
}

export interface CampusRequest {
  id: string;
  request_type: 'classroom_change' | 'period_change' | 'map_correction' | 'blocked_path';
  submitted_by_user_id: string | null;
  submitted_by_name: string;
  submitted_by_role: string;
  title: string;
  details_json: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected' | 'info_required';
  admin_comment: string | null;
  reviewed_by_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuditLog {
  id: string;
  actor_email: string;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details_json: string | null;
  created_at: string;
}

export interface QrEntryData {
  main: { gate: 'main'; label: string; url: string; qrDataUrl: string };
  back: { gate: 'back'; label: string; url: string; qrDataUrl: string };
}
