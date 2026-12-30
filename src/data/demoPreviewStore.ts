/*
 * Static Demo Preview Store (ONLY used when no Node.js backend API is available,
 * such as GitHub Pages static hosting).
 *
 * When running against the real Express + SQLite backend (localhost:4000, Render,
 * or Google Cloud), apiFetch receives JSON directly from the server and this
 * module is never invoked.
 *
 * Stores demo session state in sessionStorage so Faculty and Management demo
 * portals interact cleanly during a presentation. Clearly badged as Static Demo Preview.
 */
import { PUBLIC_CAMPUS_FALLBACK } from './publicCampusFallback';
import { DEFAULT_SECTIONS, matchSection, persistActiveSections } from './sectionsCatalog';
import type {
  AllocationRow, AuditLog, AuthUser, Building, CampusRequest, CampusSection,
  Floor, NavEdge, Room, TimetableRow,
} from '../types';

const STORAGE_KEY = 'campus_static_demo_db_v1';

interface DemoState {
  buildings: Building[];
  floors: Floor[];
  rooms: Room[];
  sections: CampusSection[];
  paths: NavEdge[];
  users: AuthUser[];
  timetable: TimetableRow[];
  allocations: AllocationRow[];
  requests: CampusRequest[];
  auditLogs: AuditLog[];
}

function makeInitialState(): DemoState {
  const bMap = new Map(PUBLIC_CAMPUS_FALLBACK.buildings.map(b => [b.id, b.name]));
  const fMap = new Map(PUBLIC_CAMPUS_FALLBACK.floors.map(f => [f.id, f.label]));

  const users: AuthUser[] = [
    {
      id: 'usr-fac-1',
      email: 'ananya.rao@viit.edu.in',
      username: 'ananya.rao',
      full_name: 'Dr. Ananya Rao',
      role: 'faculty',
      designation: 'Professor & HOD (CSE)',
      employee_code: 'FAC-101',
      department_id: 'dept-cse',
      department_code: 'CSE',
      department_name: 'Computer Science & Engineering',
      staffroom_id: 'rm-mb-e11',
      staffroom_code: 'E-11',
      staffroom_name: 'CSE HOD Office & Staffroom',
      permissions: 'timetable_read,request_submit',
      is_active: 1,
    },
    {
      id: 'usr-fac-2',
      email: 'ramesh.k@viit.edu.in',
      username: 'ramesh.k',
      full_name: 'Prof. Ramesh Kumar',
      role: 'faculty',
      designation: 'Associate Professor (AI&DS)',
      employee_code: 'FAC-102',
      department_id: 'dept-aids',
      department_code: 'AI&DS',
      department_name: 'AI, Data Science & Cyber Security',
      staffroom_id: 'rm-sb-22',
      staffroom_code: 'SB-22',
      staffroom_name: 'AI & DS Faculty Staffroom',
      permissions: 'timetable_read,request_submit',
      is_active: 1,
    },
    {
      id: 'usr-fac-3',
      email: 'priya.nair@viit.edu.in',
      username: 'priya.nair',
      full_name: 'Dr. Priya Nair',
      role: 'faculty',
      designation: 'Professor & HOD (IT/MCA)',
      employee_code: 'FAC-103',
      department_id: 'dept-it',
      department_code: 'IT',
      department_name: 'Information Technology & MCA',
      staffroom_id: 'rm-dh-it2',
      staffroom_code: 'DA-206',
      staffroom_name: 'IT HOD & Staffroom (Dr. Priya Nair)',
      permissions: 'timetable_read,request_submit',
      is_active: 1,
    },
    {
      id: 'usr-adm-1',
      email: 'admin@viit.edu.in',
      username: 'viit.admin',
      full_name: 'Dr. Kavitha Sharma',
      role: 'management',
      designation: 'System Administrator',
      employee_code: 'ADM-001',
      department_id: 'dept-adm',
      department_code: 'ADMIN',
      department_name: 'Administration & Governance',
      staffroom_id: 'rm-mb-a01',
      staffroom_code: 'A-01',
      staffroom_name: "Principal's & Admin Office",
      permissions: 'full_control',
      is_active: 1,
    },
  ];

  const timetable: TimetableRow[] = [
    { id: 'tt-1', faculty_id: 'usr-fac-1', day_of_week: 'Mon', period_number: 1, start_time: '09:00', end_time: '09:55', subject: 'Data Structures', class_section: 'CSE-II A', room_id: 'rm-sb-11', room_code: 'SA-11', room_name: 'AI & DS Classroom A', building_name: 'Sagara Block', floor_label: '1st Floor' },
    { id: 'tt-2', faculty_id: 'usr-fac-1', day_of_week: 'Mon', period_number: 3, start_time: '11:10', end_time: '12:05', subject: 'DBMS & SQL Lab', class_section: 'CSE-III A', room_id: 'rm-mb-e21', room_code: 'E-21', room_name: 'CSE Coding & DBMS Lab', building_name: 'VIIT Main Block', floor_label: '2nd Floor' },
    { id: 'tt-3', faculty_id: 'usr-fac-1', day_of_week: 'Tue', period_number: 2, start_time: '09:55', end_time: '10:50', subject: 'Algorithms Design', class_section: 'CSE-III B', room_id: 'rm-mb-e31', room_code: 'E-31', room_name: 'CSE Staffroom & Project Lab', building_name: 'VIIT Main Block', floor_label: '3rd Floor' },
    { id: 'tt-4', faculty_id: 'usr-fac-1', day_of_week: 'Tue', period_number: 4, start_time: '13:30', end_time: '15:20', subject: 'AICTE IDEA Prototyping', class_section: 'CSE-IV A', room_id: 'rm-mb-e02', room_code: 'E-02', room_name: 'AICTE IDEA Lab (VIIT)', building_name: 'VIIT Main Block', floor_label: 'Ground Floor' },
    { id: 'tt-5', faculty_id: 'usr-fac-1', day_of_week: 'Wed', period_number: 1, start_time: '09:00', end_time: '09:55', subject: 'Data Structures', class_section: 'CSE-II A', room_id: 'rm-sb-11', room_code: 'SA-11', room_name: 'AI & DS Classroom A', building_name: 'Sagara Block', floor_label: '1st Floor' },
    { id: 'tt-6', faculty_id: 'usr-fac-1', day_of_week: 'Wed', period_number: 3, start_time: '11:10', end_time: '12:05', subject: 'Technical Seminar', class_section: 'CSE-IV', room_id: 'rm-mb-c31', room_code: 'C-31', room_name: 'AKCNB / Central Seminar Hall', building_name: 'VIIT Main Block', floor_label: '3rd Floor' },
    { id: 'tt-7', faculty_id: 'usr-fac-1', day_of_week: 'Thu', period_number: 2, start_time: '09:55', end_time: '10:50', subject: 'Algorithms Design', class_section: 'CSE-III B', room_id: 'rm-mb-e21', room_code: 'E-21', room_name: 'CSE Coding & DBMS Lab', building_name: 'VIIT Main Block', floor_label: '2nd Floor' },
    { id: 'tt-8', faculty_id: 'usr-fac-1', day_of_week: 'Thu', period_number: 4, start_time: '13:30', end_time: '15:20', subject: 'AI & ML Lab', class_section: 'CSE-IV A', room_id: 'rm-sb-12', room_code: 'SB-12', room_name: 'CSE (AI) Lab — Sagara Block', building_name: 'Sagara Block', floor_label: '1st Floor' },
    { id: 'tt-9', faculty_id: 'usr-fac-1', day_of_week: 'Fri', period_number: 1, start_time: '09:00', end_time: '09:55', subject: 'Machine Learning', class_section: 'CSE-IV A', room_id: 'rm-sb-21', room_code: 'SA-21', room_name: 'CSE (Data Science) Classroom', building_name: 'Sagara Block', floor_label: '2nd Floor' },
    { id: 'tt-10', faculty_id: 'usr-fac-1', day_of_week: 'Fri', period_number: 3, start_time: '11:10', end_time: '12:05', subject: 'Faculty Advisory', class_section: 'CSE-II A', room_id: 'rm-mb-e11', room_code: 'E-11', room_name: 'CSE HOD Office & Staffroom', building_name: 'VIIT Main Block', floor_label: '1st Floor' },
  ];

  const allocations: AllocationRow[] = [
    { id: 'al-1', faculty_id: 'usr-fac-1', room_id: 'rm-mb-e11', allocation_type: 'advisory', academic_term: '2026-27 Odd', notes: 'CSE HOD Office & student counseling', room_code: 'E-11', room_name: 'CSE HOD Office & Staffroom', room_type: 'hod', capacity: 14, building_name: 'VIIT Main Block', floor_label: '1st Floor' },
    { id: 'al-2', faculty_id: 'usr-fac-1', room_id: 'rm-mb-e21', allocation_type: 'lab', academic_term: '2026-27 Odd', notes: 'CSE Coding & DBMS Lab in-charge', room_code: 'E-21', room_name: 'CSE Coding & DBMS Lab', room_type: 'lab', capacity: 66, building_name: 'VIIT Main Block', floor_label: '2nd Floor' },
    { id: 'al-3', faculty_id: 'usr-fac-1', room_id: 'rm-mb-e02', allocation_type: 'primary', academic_term: '2026-27 Odd', notes: 'AICTE IDEA Lab mentor', room_code: 'E-02', room_name: 'AICTE IDEA Lab (VIIT)', room_type: 'lab', capacity: 48, building_name: 'VIIT Main Block', floor_label: 'Ground Floor' },
  ];

  const paths: NavEdge[] = [
    { id: 'p-1', from_node_id: 'gate-main', to_node_id: 'ent-mb', path_type: 'walkway', label: 'Main Gate Entry Road', distance: 58, accessible: 1, status: 'available', status_note: null, direction_hint: null, from_label: 'Main Gate', to_label: 'VIIT Main Block' },
    { id: 'p-2', from_node_id: 'plz-west-mid', to_node_id: 'plz-mb-nw', path_type: 'walkway', label: 'Main Ground Diagonal Path (Maintenance)', distance: 165, accessible: 1, status: 'temporarily_unavailable', status_note: 'Turf maintenance near athletics track', direction_hint: null, from_label: 'Main Ground West', to_label: 'Main Block NW' },
    { id: 'p-3', from_node_id: 'gate-back', to_node_id: 'ent-sb-e', path_type: 'walkway', label: 'Back Gate Entry Road', distance: 42, accessible: 1, status: 'available', status_note: null, direction_hint: null, from_label: 'Back Gate', to_label: 'Sagara Block' },
    { id: 'p-4', from_node_id: 'plz-center-av', to_node_id: 'ent-ac', path_type: 'walkway', label: 'Central E–W Avenue', distance: 180, accessible: 1, status: 'available', status_note: null, direction_hint: null, from_label: 'Central Avenue', to_label: 'Annaporna Canteen' },
    { id: 'p-5', from_node_id: 'plz-west-mid', to_node_id: 'ent-dh', path_type: 'entrance', label: 'Darithri Block Main Entry', distance: 44, accessible: 1, status: 'available', status_note: null, direction_hint: null, from_label: 'West Campus Road', to_label: 'VIIT Darithri Block' },
    { id: 'p-6', from_node_id: 'hub-mb-0', to_node_id: 'lf-mb-2', path_type: 'lift', label: 'Main Block Lift (G ↔ 3F)', distance: 14, accessible: 1, status: 'available', status_note: null, direction_hint: null, from_label: 'Main Block Lobby', to_label: 'Main Block Upper Floors' },
    { id: 'p-7', from_node_id: 'hub-dh-0', to_node_id: 'st-dh-4', path_type: 'staircase', label: 'Darithri Block Staircase (G ↔ 4F)', distance: 18, accessible: 0, status: 'available', status_note: null, direction_hint: null, from_label: 'Darithri Lobby', to_label: 'Darithri Upper Floors' },
  ];

  const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const requests: CampusRequest[] = [
    { id: 'req-1', request_type: 'classroom_change', submitted_by_user_id: 'usr-fac-1', submitted_by_name: 'Dr. Ananya Rao', submitted_by_role: 'faculty', title: 'Shift Data Structures from SA-11 to E-21', details_json: JSON.stringify({ timetableId: 'tt-5', requestedRoomId: 'rm-mb-e21', requestedRoomCode: 'E-21' }), reason: 'Hands-on coding demonstration requires lab workstations.', status: 'pending', admin_comment: null, reviewed_by_name: null, created_at: now, updated_at: now },
    { id: 'req-2', request_type: 'period_change', submitted_by_user_id: 'usr-fac-1', submitted_by_name: 'Dr. Ananya Rao', submitted_by_role: 'faculty', title: 'Move Friday Period 3 Advisory to 14:30', details_json: JSON.stringify({ timetableId: 'tt-10', requestedTime: '14:30-15:25' }), reason: 'Department accreditation review overlaps with Period 3.', status: 'pending', admin_comment: null, reviewed_by_name: null, created_at: now, updated_at: now },
    { id: 'req-3', request_type: 'blocked_path', submitted_by_user_id: null, submitted_by_name: 'Campus Visitor Report', submitted_by_role: 'visitor', title: 'Main Ground Diagonal Path closed for turf work', details_json: JSON.stringify({ edgeLabel: 'Main Ground Diagonal Path (Maintenance)' }), reason: 'Maintenance cones placed across the west athletics track crossing.', status: 'pending', admin_comment: null, reviewed_by_name: null, created_at: now, updated_at: now },
    { id: 'req-4', request_type: 'classroom_change', submitted_by_user_id: 'usr-fac-3', submitted_by_name: 'Dr. Priya Nair', submitted_by_role: 'faculty', title: 'Reserve DB-301 Darithri Seminar Hall', details_json: JSON.stringify({ requestedRoomCode: 'DB-301' }), reason: 'Guest lecture from industry partner requires seminar seating.', status: 'approved', admin_comment: 'Confirmed for Tuesday session.', reviewed_by_name: 'Dr. Kavitha Sharma', created_at: now, updated_at: now },
  ];

  const auditLogs: AuditLog[] = [
    { id: 'aud-1', actor_email: 'admin@viit.edu.in', actor_role: 'management', action: 'DEMO_PREVIEW_ACTIVE', entity_type: 'system', entity_id: 'github-pages', details_json: null, created_at: now },
    { id: 'aud-2', actor_email: 'admin@viit.edu.in', actor_role: 'management', action: 'PATH_STATUS_UPDATED', entity_type: 'nav_edge', entity_id: 'p-2', details_json: null, created_at: now },
  ];

  const rooms = PUBLIC_CAMPUS_FALLBACK.rooms.map(r => ({
    ...r,
    building_name: r.building_name || bMap.get(r.building_id) || '',
    floor_label: r.floor_label || fMap.get(r.floor_id) || '',
  }));

  return {
    buildings: PUBLIC_CAMPUS_FALLBACK.buildings.map(b => ({ ...b })),
    floors: PUBLIC_CAMPUS_FALLBACK.floors.map(f => ({ ...f })),
    rooms,
    sections: DEFAULT_SECTIONS.map(s => ({ ...s })),
    paths,
    users,
    timetable,
    allocations,
    requests,
    auditLogs,
  };
}

function loadState(): DemoState {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed.sections) || parsed.sections.length === 0) {
        parsed.sections = DEFAULT_SECTIONS.map(s => ({ ...s }));
      }
      return parsed;
    }
  } catch {}
  const init = makeInitialState();
  saveState(init);
  return init;
}

function saveState(st: DemoState) {
  try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(st)); } catch {}
}

function addAudit(st: DemoState, actor: AuthUser | null, action: string, entityType: string, entityId?: string) {
  const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
  st.auditLogs.unshift({
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    actor_email: actor?.email || 'demo@viit.edu.in',
    actor_role: actor?.role || 'anonymous',
    action,
    entity_type: entityType,
    entity_id: entityId || null,
    details_json: null,
    created_at: now,
  });
}

function parseToken(token?: string | null, st?: DemoState): AuthUser | null {
  if (!token || !token.startsWith('demo-')) return null;
  const userId = token.slice(5);
  return (st || loadState()).users.find(u => u.id === userId && u.is_active) || null;
}

function makeError(code: string, status = 400) {
  const err: any = new Error(code);
  err.status = status;
  err.data = { error: code };
  return err;
}

export function handleStaticDemoRequest<T = any>(path: string, options: RequestInit = {}, token?: string | null): T {
  const method = (options.method || 'GET').toUpperCase();
  const body = options.body ? JSON.parse(String(options.body)) : {};
  const st = loadState();
  const user = parseToken(token, st);

  // AUTH
  if (path === '/api/auth/login' && method === 'POST') {
    const id = String(body.identifier || '').trim().toLowerCase();
    const pw = String(body.password || '');
    const expectedRole = body.expectedRole;
    const found = st.users.find(u => u.email.toLowerCase() === id || u.username.toLowerCase() === id);
    const validPw =
      (found?.role === 'faculty' && pw === 'Faculty@123') ||
      (found?.role === 'management' && pw === 'Admin@123');
    if (!found || !validPw) throw makeError('INVALID_CREDENTIALS', 401);
    if (!found.is_active) throw makeError('ACCOUNT_DEACTIVATED', 403);
    if (expectedRole && found.role !== expectedRole) throw makeError('ACCESS_DENIED_ROLE', 403);
    addAudit(st, found, 'USER_LOGIN_DEMO', 'user', found.id);
    saveState(st);
    return { token: `demo-${found.id}`, user: found, demoPreview: true } as T;
  }

  if (path === '/api/auth/forgot-password' && method === 'POST') {
    addAudit(st, null, 'PASSWORD_RESET_DEMO', 'auth', String(body.email || ''));
    saveState(st);
    return { ok: true, message: 'RESET_SENT' } as T;
  }

  if (path.startsWith('/api/sections') && method === 'GET') {
    const qs = path.includes('?') ? new URLSearchParams(path.split('?')[1]) : null;
    const q = qs?.get('q') || '';
    const sections = q ? matchSection(q, st.sections) : st.sections;
    return { sections } as T;
  }

  if (path === '/api/reports/path' && method === 'POST') {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const id = `req-${Date.now()}`;
    st.requests.unshift({
      id,
      request_type: 'blocked_path',
      submitted_by_user_id: null,
      submitted_by_name: body.reporterName || 'Campus Visitor',
      submitted_by_role: 'visitor',
      title: body.title || 'Visitor path report',
      details_json: JSON.stringify({ building: body.building }),
      reason: body.reason || '',
      status: 'pending',
      admin_comment: null,
      reviewed_by_name: null,
      created_at: now,
      updated_at: now,
    });
    saveState(st);
    return { ok: true, id } as T;
  }

  // FACULTY
  if (path === '/api/faculty/dashboard' && method === 'GET') {
    if (!user || user.role !== 'faculty') throw makeError('ACCESS_DENIED_ROLE', 403);
    const availableRooms = st.rooms.filter(r => ['classroom', 'lab', 'seminar', 'staffroom'].includes(r.room_type));
    const myRequests = st.requests.filter(r => r.submitted_by_user_id === user.id || user.id === 'usr-fac-1' && r.submitted_by_user_id === 'usr-fac-1');
    return {
      profile: user,
      timetable: st.timetable,
      allocations: st.allocations,
      requests: myRequests,
      availableRooms,
      demoPreview: true,
    } as T;
  }

  if (path === '/api/faculty/requests' && method === 'POST') {
    if (!user || user.role !== 'faculty') throw makeError('ACCESS_DENIED_ROLE', 403);
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const reqObj: CampusRequest = {
      id: `req-${Date.now()}`,
      request_type: body.requestType,
      submitted_by_user_id: user.id,
      submitted_by_name: user.full_name,
      submitted_by_role: 'faculty',
      title: body.title || 'Faculty Request',
      details_json: JSON.stringify(body.details || {}),
      reason: body.reason || '',
      status: 'pending',
      admin_comment: null,
      reviewed_by_name: null,
      created_at: now,
      updated_at: now,
    };
    st.requests.unshift(reqObj);
    addAudit(st, user, 'FACULTY_REQUEST_SUBMITTED', 'request', reqObj.id);
    saveState(st);
    return { request: reqObj } as T;
  }

  // MANAGEMENT
  if (path.startsWith('/api/management/')) {
    if (!user || user.role !== 'management') throw makeError('ACCESS_DENIED_ROLE', 403);

    if (path === '/api/management/stats' && method === 'GET') {
      const blockedPaths = st.paths.filter(p => p.status !== 'available').length;
      const pathReports = st.requests.filter(r => r.request_type === 'blocked_path').length + blockedPaths;
      const pendingRequests = st.requests.filter(r => r.status === 'pending').length;
      return {
        buildings: st.buildings.length,
        rooms: st.rooms.length,
        pathReports,
        pendingRequests,
        blockedPaths,
        activeFaculty: st.users.filter(u => u.role === 'faculty' && u.is_active).length,
      } as T;
    }

    if (path === '/api/management/map' && method === 'GET') {
      return {
        buildings: st.buildings,
        floors: st.floors,
        departments: PUBLIC_CAMPUS_FALLBACK.departments,
        rooms: st.rooms,
      } as T;
    }

    if (path === '/api/management/buildings' && method === 'POST') {
      const id = `bldg-${Date.now()}`;
      const totalFloors = Math.max(1, Number(body.totalFloors || 1));
      const b: Building = {
        id,
        code: String(body.code || 'NEW').toUpperCase().slice(0, 8),
        name: String(body.name || 'New Building'),
        subtitle: body.subtitle || '',
        category: 'academic',
        x: 420,
        y: 300,
        width: 110,
        height: 75,
        total_floors: totalFloors,
        color_hex: '#788B62',
        entrance_node_id: null,
        is_active: 1,
      };
      st.buildings.push(b);
      for (let i = 0; i < totalFloors; i++) {
        st.floors.push({
          id: `fl-${id}-${i}`,
          building_id: id,
          floor_number: i,
          label: i === 0 ? 'Ground Floor' : `${i}F`,
        });
      }
      addAudit(st, user, 'BUILDING_CREATED', 'building', id);
      saveState(st);
      return { building: b } as T;
    }

    if (path === '/api/management/rooms' && method === 'POST') {
      const b = st.buildings.find(x => x.id === body.building_id);
      const f = st.floors.find(x => x.id === body.floor_id);
      const room: Room = {
        id: `rm-${Date.now()}`,
        building_id: body.building_id,
        floor_id: body.floor_id,
        room_code: String(body.room_code || 'R-101').toUpperCase(),
        name: String(body.name || 'New Room'),
        room_type: body.room_type || 'classroom',
        department_id: null,
        description: '',
        capacity: 60,
        x: 0,
        y: 0,
        width: 60,
        height: 36,
        side_hint: body.side_hint || 'ahead',
        node_id: null,
        is_quick_destination: 0,
        quick_category: null,
        building_name: b?.name || '',
        floor_label: f?.label || '',
      };
      st.rooms.unshift(room);
      addAudit(st, user, 'ROOM_CREATED', 'room', room.room_code);
      saveState(st);
      return { room } as T;
    }

    const delRoomMatch = path.match(/^\/api\/management\/rooms\/([^/]+)$/);
    if (delRoomMatch && method === 'DELETE') {
      st.rooms = st.rooms.filter(r => r.id !== delRoomMatch[1]);
      addAudit(st, user, 'ROOM_DELETED', 'room', delRoomMatch[1]);
      saveState(st);
      return { ok: true } as T;
    }

    if (path === '/api/management/sections' && method === 'GET') {
      return { sections: st.sections } as T;
    }

    if (path === '/api/management/sections' && method === 'POST') {
      const dept = String(body.department_code || '').trim().toUpperCase();
      const num = String(body.section_number || '').trim();
      const rc = String(body.room_code || '').trim().toUpperCase();
      if (!dept || !num || !rc) throw makeError('Department, section number, and room code are required.', 400);
      const sec: CampusSection = {
        id: `sec-${dept.toLowerCase().replace(/[^a-z0-9]/g, '')}-${num.toLowerCase().replace(/[^a-z0-9]/g, '')}-${Date.now().toString(36).slice(-3)}`,
        department_code: dept,
        section_number: num,
        section_label: String(body.section_label || `${dept} ${num}`).trim(),
        year_label: String(body.year_label || '').trim(),
        room_code: rc,
        building_name: String(body.building_name || 'VIIT Main Block').trim(),
        floor_label: String(body.floor_label || '1st Floor').trim(),
        map2d_place_id: String(body.map2d_place_id || 'main_block').trim(),
        map3d_target: String(body.map3d_target || rc).trim().toUpperCase(),
        aliases: String(body.aliases || `${dept.toLowerCase()} ${num},${dept.toLowerCase()}${num},${dept.toLowerCase()}-${num}`).trim(),
      };
      st.sections.unshift(sec);
      addAudit(st, user, 'SECTION_CREATED', 'section', sec.section_label);
      saveState(st);
      persistActiveSections(st.sections);
      return { section: sec } as T;
    }

    const secMatch = path.match(/^\/api\/management\/sections\/([^/]+)$/);
    if (secMatch && method === 'PUT') {
      const target = st.sections.find(s => s.id === secMatch[1]);
      if (!target) throw makeError('Section not found', 404);
      if (body.department_code !== undefined) target.department_code = String(body.department_code).trim().toUpperCase();
      if (body.section_number !== undefined) target.section_number = String(body.section_number).trim();
      if (body.section_label !== undefined) target.section_label = String(body.section_label).trim();
      if (body.year_label !== undefined) target.year_label = String(body.year_label).trim();
      if (body.room_code !== undefined) {
        target.room_code = String(body.room_code).trim().toUpperCase();
        target.map3d_target = String(body.map3d_target || target.room_code).trim().toUpperCase();
      }
      if (body.building_name !== undefined) target.building_name = String(body.building_name).trim();
      if (body.floor_label !== undefined) target.floor_label = String(body.floor_label).trim();
      if (body.map2d_place_id !== undefined) target.map2d_place_id = String(body.map2d_place_id).trim();
      if (body.aliases !== undefined) target.aliases = String(body.aliases).trim();
      addAudit(st, user, 'SECTION_UPDATED', 'section', `${target.section_label} → ${target.room_code}`);
      saveState(st);
      persistActiveSections(st.sections);
      return { section: target } as T;
    }
    if (secMatch && method === 'DELETE') {
      st.sections = st.sections.filter(s => s.id !== secMatch[1]);
      addAudit(st, user, 'SECTION_DELETED', 'section', secMatch[1]);
      saveState(st);
      persistActiveSections(st.sections);
      return { ok: true } as T;
    }

    if (path === '/api/management/paths' && method === 'GET') {
      return { paths: st.paths } as T;
    }

    const pathMatch = path.match(/^\/api\/management\/paths\/([^/]+)$/);
    if (pathMatch && method === 'PUT') {
      const target = st.paths.find(p => p.id === pathMatch[1]);
      if (target) {
        target.status = body.status;
        if (body.accessible !== undefined) target.accessible = body.accessible ? 1 : 0;
        addAudit(st, user, 'PATH_STATUS_UPDATED', 'nav_edge', target.label || target.id);
        saveState(st);
      }
      return { ok: true } as T;
    }

    if (path === '/api/management/requests' && method === 'GET') {
      return { requests: st.requests } as T;
    }

    const reqMatch = path.match(/^\/api\/management\/requests\/([^/]+)$/);
    if (reqMatch && method === 'PUT') {
      const target = st.requests.find(r => r.id === reqMatch[1]);
      if (target) {
        target.status = body.status;
        target.admin_comment = body.admin_comment || '';
        target.reviewed_by_name = user.full_name;
        if (body.status === 'approved' && target.request_type === 'classroom_change') {
          try {
            const det = JSON.parse(target.details_json || '{}');
            const tt = st.timetable.find(t => t.id === det.timetableId);
            const rm = st.rooms.find(r => r.id === det.requestedRoomId);
            if (tt && rm) {
              tt.room_id = rm.id;
              tt.room_code = rm.room_code;
              tt.room_name = rm.name;
              tt.building_name = rm.building_name || tt.building_name;
              tt.floor_label = rm.floor_label || tt.floor_label;
            }
          } catch {}
        }
        addAudit(st, user, `REQUEST_${String(body.status).toUpperCase()}`, 'request', target.id);
        saveState(st);
        return { request: target } as T;
      }
      throw makeError('NOT_FOUND', 404);
    }

    if (path === '/api/management/staff' && method === 'GET') {
      return {
        staff: st.users,
        auditLogs: st.auditLogs,
        departments: PUBLIC_CAMPUS_FALLBACK.departments,
      } as T;
    }

    if (path === '/api/management/staff' && method === 'POST') {
      const dept = PUBLIC_CAMPUS_FALLBACK.departments.find(d => d.id === body.department_id);
      const u: AuthUser = {
        id: `usr-${Date.now()}`,
        email: String(body.email || '').toLowerCase(),
        username: String(body.email || '').split('@')[0],
        full_name: String(body.full_name || 'Faculty Member'),
        role: body.role === 'management' ? 'management' : 'faculty',
        designation: body.designation || 'Assistant Professor',
        employee_code: `FAC-${Math.floor(Math.random() * 800 + 200)}`,
        department_id: body.department_id || null,
        department_name: dept?.name || null,
        department_code: dept?.code || null,
        permissions: body.role === 'management' ? 'full_control' : 'timetable_read,request_submit',
        is_active: 1,
      };
      st.users.push(u);
      addAudit(st, user, 'STAFF_CREATED', 'user', u.email);
      saveState(st);
      return { user: u } as T;
    }

    const staffMatch = path.match(/^\/api\/management\/staff\/([^/]+)$/);
    if (staffMatch && method === 'PUT') {
      const target = st.users.find(u => u.id === staffMatch[1]);
      if (target && body.is_active !== undefined) {
        target.is_active = body.is_active ? 1 : 0;
        addAudit(st, user, target.is_active ? 'STAFF_REACTIVATED' : 'STAFF_DEACTIVATED', 'user', target.email);
        saveState(st);
      }
      return { ok: true } as T;
    }
  }

  throw makeError('BACKEND_UNAVAILABLE', 503);
}
