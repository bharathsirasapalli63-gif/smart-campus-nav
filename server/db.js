import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

export const DB_PATH = process.env.CAMPUS_DB_PATH || path.join(dataDir, 'campus.db');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS departments (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      hod_name TEXT,
      email TEXT
    );

    CREATE TABLE IF NOT EXISTS buildings (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      subtitle TEXT,
      category TEXT NOT NULL,
      x REAL NOT NULL,
      y REAL NOT NULL,
      width REAL NOT NULL,
      height REAL NOT NULL,
      total_floors INTEGER NOT NULL DEFAULT 1,
      color_hex TEXT NOT NULL DEFAULT '#652B35',
      entrance_node_id TEXT,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS floors (
      id TEXT PRIMARY KEY,
      building_id TEXT NOT NULL,
      floor_number INTEGER NOT NULL,
      label TEXT NOT NULL,
      UNIQUE(building_id, floor_number),
      FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS nav_nodes (
      id TEXT PRIMARY KEY,
      building_id TEXT,
      floor_id TEXT,
      label TEXT NOT NULL,
      node_type TEXT NOT NULL, -- gate | plaza | entrance | corridor | staircase | lift | room
      x REAL NOT NULL,
      y REAL NOT NULL,
      z REAL NOT NULL DEFAULT 0,
      FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE SET NULL,
      FOREIGN KEY (floor_id) REFERENCES floors(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS nav_edges (
      id TEXT PRIMARY KEY,
      from_node_id TEXT NOT NULL,
      to_node_id TEXT NOT NULL,
      path_type TEXT NOT NULL, -- walkway | corridor | staircase | lift | entrance
      label TEXT,
      distance REAL NOT NULL DEFAULT 10,
      accessible INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'available', -- available | blocked | temporarily_unavailable
      status_note TEXT,
      direction_hint TEXT,
      FOREIGN KEY (from_node_id) REFERENCES nav_nodes(id) ON DELETE CASCADE,
      FOREIGN KEY (to_node_id) REFERENCES nav_nodes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS rooms (
      id TEXT PRIMARY KEY,
      building_id TEXT NOT NULL,
      floor_id TEXT NOT NULL,
      room_code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      room_type TEXT NOT NULL, -- classroom | lab | hod | staffroom | office | library | canteen | medical | washroom | seminar | exam | parking | facility
      department_id TEXT,
      description TEXT,
      capacity INTEGER,
      x REAL NOT NULL,
      y REAL NOT NULL,
      width REAL NOT NULL DEFAULT 52,
      height REAL NOT NULL DEFAULT 36,
      side_hint TEXT DEFAULT 'ahead', -- left | right | ahead
      node_id TEXT,
      is_quick_destination INTEGER NOT NULL DEFAULT 0,
      quick_category TEXT,
      FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE CASCADE,
      FOREIGN KEY (floor_id) REFERENCES floors(id) ON DELETE CASCADE,
      FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL,
      FOREIGN KEY (node_id) REFERENCES nav_nodes(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL, -- faculty | management
      designation TEXT,
      employee_code TEXT,
      department_id TEXT,
      staffroom_id TEXT,
      permissions TEXT NOT NULL DEFAULT 'basic',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL,
      FOREIGN KEY (staffroom_id) REFERENCES rooms(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS timetables (
      id TEXT PRIMARY KEY,
      faculty_id TEXT NOT NULL,
      day_of_week TEXT NOT NULL, -- Mon | Tue | Wed | Thu | Fri
      period_number INTEGER NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      subject TEXT NOT NULL,
      class_section TEXT NOT NULL,
      room_id TEXT NOT NULL,
      FOREIGN KEY (faculty_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS classroom_allocations (
      id TEXT PRIMARY KEY,
      faculty_id TEXT NOT NULL,
      room_id TEXT NOT NULL,
      allocation_type TEXT NOT NULL, -- primary | lab | advisory
      academic_term TEXT NOT NULL DEFAULT '2026-27 Odd',
      notes TEXT,
      FOREIGN KEY (faculty_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS requests (
      id TEXT PRIMARY KEY,
      request_type TEXT NOT NULL, -- classroom_change | period_change | map_correction | blocked_path
      submitted_by_user_id TEXT,
      submitted_by_name TEXT NOT NULL,
      submitted_by_role TEXT NOT NULL, -- faculty | visitor | student
      title TEXT NOT NULL,
      details_json TEXT NOT NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending', -- pending | approved | rejected | info_required
      admin_comment TEXT,
      reviewed_by_id TEXT,
      reviewed_by_name TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (submitted_by_user_id) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (reviewed_by_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS helplines (
      id TEXT PRIMARY KEY,
      office_key TEXT NOT NULL UNIQUE,
      official_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      location_text TEXT NOT NULL,
      room_id TEXT,
      hours TEXT NOT NULL,
      is_emergency INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_user_id TEXT,
      actor_email TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      details_json TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sections (
      id TEXT PRIMARY KEY,
      department_code TEXT NOT NULL,
      section_number TEXT NOT NULL,
      section_label TEXT NOT NULL,
      year_label TEXT,
      room_code TEXT NOT NULL,
      building_name TEXT NOT NULL,
      floor_label TEXT NOT NULL,
      map2d_place_id TEXT NOT NULL,
      map3d_target TEXT NOT NULL,
      aliases TEXT
    );
  `);
}

export function logAudit({ actorUserId = null, actorEmail, actorRole, action, entityType, entityId = null, details = null }) {
  const id = `aud-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  db.prepare(`
    INSERT INTO audit_logs (id, actor_user_id, actor_email, actor_role, action, entity_type, entity_id, details_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, actorUserId, actorEmail, actorRole, action, entityType, entityId, details ? JSON.stringify(details) : null);
}
