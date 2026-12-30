import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import QRCode from 'qrcode';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { db, logAudit } from './db.js';
import { seedDatabase } from './seed.js';
import { requireAuth, requireRole, signToken } from './auth.js';
import { calculateRoute } from './navigator.js';
import { fuzzyFindCampusLocations } from './rooms-full-seed.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 4000);

// Initialize and seed DB if empty
seedDatabase({ force: false });

app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ ok: true, campus: 'VIIT Duvvada', timestamp: new Date().toISOString() });
});

// ---------------------------------------------------------------------------
// QR CODE GENERATION (unique Main Gate & Back Gate entry URLs)
// ---------------------------------------------------------------------------
app.get('/api/qr', async (req, res) => {
  try {
    const rawHost = req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`;
    const rawProto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
    const host = String(rawHost).split(',')[0].trim();
    const proto = String(rawProto).split(',')[0].trim();
    const origin = (typeof req.query.origin === 'string' && req.query.origin.startsWith('http'))
      ? req.query.origin.replace(/\/$/, '')
      : `${proto}://${host}`;

    const mainUrl = `${origin}/?gate=main`;
    const backUrl = `${origin}/?gate=back`;

    const [mainQr, backQr] = await Promise.all([
      QRCode.toDataURL(mainUrl, { width: 280, margin: 2, color: { dark: '#302E29', light: '#F7F3E9' } }),
      QRCode.toDataURL(backUrl, { width: 280, margin: 2, color: { dark: '#302E29', light: '#F7F3E9' } }),
    ]);

    res.json({
      main: { gate: 'main', label: 'Main Gate', url: mainUrl, qrDataUrl: mainQr },
      back: { gate: 'back', label: 'Back Gate', url: backUrl, qrDataUrl: backQr },
    });
  } catch (err) {
    res.status(500).json({ error: 'QR generation failed' });
  }
});

// ---------------------------------------------------------------------------
// PUBLIC VERIFIED CAMPUS READ APIS
// ---------------------------------------------------------------------------
app.get('/api/campus', (req, res) => {
  const buildings = db.prepare(`SELECT * FROM buildings WHERE is_active = 1 ORDER BY code`).all();
  const floors = db.prepare(`SELECT * FROM floors ORDER BY building_id, floor_number`).all();
  const departments = db.prepare(`SELECT * FROM departments ORDER BY code`).all();
  const rooms = db.prepare(`
    SELECT r.*, b.name as building_name, b.code as building_code, f.floor_number, f.label as floor_label,
           d.code as department_code, d.name as department_name
    FROM rooms r
    JOIN buildings b ON b.id = r.building_id
    JOIN floors f ON f.id = r.floor_id
    LEFT JOIN departments d ON d.id = r.department_id
    ORDER BY b.code, f.floor_number, r.room_code
  `).all();
  const nodes = db.prepare(`SELECT * FROM nav_nodes`).all();
  const edges = db.prepare(`SELECT * FROM nav_edges`).all();
  const staffDirectory = db.prepare(`
    SELECT u.id, u.full_name, u.designation, d.code as department_code, d.name as department_name,
           r.id as staffroom_id, r.room_code as staffroom_code, r.name as staffroom_name,
           b.name as building_name, f.label as floor_label
    FROM users u
    LEFT JOIN departments d ON d.id = u.department_id
    LEFT JOIN rooms r ON r.id = u.staffroom_id
    LEFT JOIN buildings b ON b.id = r.building_id
    LEFT JOIN floors f ON f.id = r.floor_id
    WHERE u.role = 'faculty' AND u.is_active = 1
    ORDER BY u.full_name
  `).all();
  const helplines = db.prepare(`SELECT * FROM helplines ORDER BY sort_order`).all();
  const sections = db.prepare(`SELECT * FROM sections ORDER BY department_code, section_number`).all();

  res.json({ buildings, floors, departments, rooms, nodes, edges, staffDirectory, helplines, sections });
});

function normalizeSectionText(str) {
  return String(str || '').toLowerCase().replace(/[_–—-]+/g, ' ').replace(/\s+/g, ' ').trim();
}
function sectionLetterToNum(ch) {
  const map = { a: '1', b: '2', c: '3', d: '4', e: '5' };
  return map[ch] || ch;
}
function matchSectionsList(list, rawQuery, deptFilter) {
  let pool = list;
  if (deptFilter) {
    const df = normalizeSectionText(deptFilter);
    pool = pool.filter(s => normalizeSectionText(s.department_code) === df);
  }
  const q = normalizeSectionText(rawQuery);
  if (!q) return pool;
  const compact = q.replace(/\s+/g, '');
  const scored = [];
  for (const sec of pool) {
    const labelNorm = normalizeSectionText(sec.section_label);
    const labelCompact = labelNorm.replace(/\s+/g, '');
    const deptNorm = normalizeSectionText(sec.department_code);
    const roomNorm = normalizeSectionText(sec.room_code);
    const aliasList = String(sec.aliases || '').split(',').map(normalizeSectionText).filter(Boolean);
    let score = 0;
    if (q === labelNorm || compact === labelCompact) score = 100;
    else if (aliasList.some(a => a === q || a.replace(/\s+/g, '') === compact)) score = 95;
    else if (q === roomNorm || compact === roomNorm.replace(/\s+/g, '')) score = 90;
    else if (aliasList.some(a => a.length > 2 && q.includes(a))) score = 84;
    else if (labelNorm.includes(q) || labelCompact.includes(compact)) score = 74;
    else if (deptNorm === q || deptNorm.includes(q)) score = 60;
    else {
      const m = q.match(/([a-z&]+)\s*([1-9]|[a-e])\b/);
      if (m) {
        const dPart = m[1].replace(/\s+/g, '');
        const nPart = sectionLetterToNum(m[2]);
        const secDeptCompact = deptNorm.replace(/[^a-z0-9&]/g, '');
        if ((secDeptCompact === dPart || (dPart === 'mech' && secDeptCompact === 'me') || (dPart === 'aids' && secDeptCompact === 'ai&ds')) && String(sec.section_number) === nPart) {
          score = 92;
        }
      }
    }
    if (score > 0) scored.push({ sec, score });
  }
  scored.sort((a, b) => b.score - a.score || a.sec.section_label.localeCompare(b.sec.section_label));
  return scored.map(x => x.sec);
}

app.get('/api/sections', (req, res) => {
  const q = String(req.query.q || '').trim();
  const dept = String(req.query.dept || '').trim();
  const all = db.prepare(`SELECT * FROM sections ORDER BY department_code, section_number`).all();
  const sections = (q || dept) ? matchSectionsList(all, q, dept) : all;
  res.json({ sections });
});

app.get('/api/helplines', (req, res) => {
  const helplines = db.prepare(`SELECT * FROM helplines ORDER BY sort_order`).all();
  res.json({ helplines });
});

app.get('/api/search', (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const category = String(req.query.category || '').trim().toLowerCase();

  let rooms = db.prepare(`
    SELECT r.*, b.name as building_name, b.code as building_code, f.floor_number, f.label as floor_label,
           d.code as department_code, d.name as department_name
    FROM rooms r
    JOIN buildings b ON b.id = r.building_id
    JOIN floors f ON f.id = r.floor_id
    LEFT JOIN departments d ON d.id = r.department_id
    ORDER BY r.is_quick_destination DESC, b.code, f.floor_number, r.room_code
  `).all();

  // Include faculty names attached to staffrooms for searching by professor name
  const staff = db.prepare(`
    SELECT u.full_name, u.designation, u.staffroom_id
    FROM users u WHERE u.role = 'faculty' AND u.is_active = 1 AND u.staffroom_id IS NOT NULL
  `).all();
  const staffByRoom = new Map();
  for (const s of staff) {
    const arr = staffByRoom.get(s.staffroom_id) || [];
    arr.push(s.full_name);
    staffByRoom.set(s.staffroom_id, arr);
  }
  rooms = rooms.map(r => ({ ...r, faculty_names: staffByRoom.get(r.id) || [] }));

  if (category) {
    if (category === 'staffroom') {
      rooms = rooms.filter(r => r.room_type === 'staffroom' || r.quick_category === 'staffroom' || r.faculty_names.length > 0);
    } else if (category === 'classroom') {
      rooms = rooms.filter(r => r.room_type === 'classroom' || r.room_type === 'lab');
    } else {
      rooms = rooms.filter(r => r.quick_category === category || r.room_type === category);
    }
  }

  if (q) {
    rooms = rooms.filter(r => {
      const hay = [
        r.room_code, r.name, r.building_name, r.building_code, r.floor_label,
        r.department_name || '', r.department_code || '', r.description || '',
        r.room_type, ...r.faculty_names,
      ].join(' ').toLowerCase();
      return hay.includes(q);
    });
  }

  res.json({ results: rooms.slice(0, 30) });
});

app.post('/api/navigate', (req, res) => {
  const { gate = 'main', destinationRoomId, accessibleOnly = false } = req.body || {};
  if (!destinationRoomId) {
    return res.status(400).json({ ok: false, error: 'MISSING_DESTINATION' });
  }
  const route = calculateRoute({
    gate: gate === 'back' ? 'back' : 'main',
    destinationRoomId: String(destinationRoomId),
    accessibleOnly: Boolean(accessibleOnly),
  });
  res.json(route);
});

// Visitor / Student report for blocked pathway or map correction
app.post('/api/reports/path', (req, res) => {
  const { title, edgeLabel, building, reason, reporterName } = req.body || {};
  if (!reason || String(reason).trim().length < 4) {
    return res.status(400).json({ error: 'Please describe the path issue.' });
  }
  const id = `req-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  db.prepare(`
    INSERT INTO requests (id, request_type, submitted_by_user_id, submitted_by_name, submitted_by_role, title, details_json, reason, status)
    VALUES (?, 'blocked_path', NULL, ?, 'visitor', ?, ?, ?, 'pending')
  `).run(
    id,
    String(reporterName || 'Campus Visitor').slice(0, 80),
    String(title || `Path report: ${edgeLabel || building || 'Campus walkway'}`).slice(0, 140),
    JSON.stringify({ edgeLabel: edgeLabel || null, building: building || null }),
    String(reason).slice(0, 500)
  );
  res.status(201).json({ ok: true, id });
});

// ---------------------------------------------------------------------------
// VERIFIED DB-GROUNDED CAMPUS AI ASSISTANT (Never invents locations!)
// ---------------------------------------------------------------------------
app.post('/api/assistant', (req, res) => {
  const question = String(req.body?.question || '').trim();
  const gate = req.body?.gate === 'back' ? 'back' : 'main';
  if (!question) {
    return res.status(400).json({ verified: false, error: 'EMPTY_QUESTION' });
  }

  const q = question.toLowerCase();
  const reception = db.prepare(`SELECT * FROM helplines WHERE office_key = 'reception'`).get();

  const allRooms = db.prepare(`
    SELECT r.*, b.name as building_name, f.label as floor_label, d.name as department_name, d.code as department_code
    FROM rooms r
    JOIN buildings b ON b.id = r.building_id
    JOIN floors f ON f.id = r.floor_id
    LEFT JOIN departments d ON d.id = r.department_id
  `).all();

  const staff = db.prepare(`
    SELECT u.full_name, u.designation, r.id as room_id, r.room_code, r.name as room_name, b.name as building_name, f.label as floor_label
    FROM users u
    JOIN rooms r ON r.id = u.staffroom_id
    JOIN buildings b ON b.id = r.building_id
    JOIN floors f ON f.id = r.floor_id
    WHERE u.role = 'faculty' AND u.is_active = 1
  `).all();

  // Check Department + Section -> Room Number FIRST (e.g., "Where is ECE 2?", "ece 1", "cse 3", "ai&ds 2")
  const allSections = db.prepare(`SELECT * FROM sections ORDER BY department_code, section_number`).all();
  const cleanQ = q.replace(/[?.!]/g, '').trim();
  const hasDeptAndNum = /\b(ece|cse|it|me|mech|eee|mca|fe|aids|ai&ds|cai|cds|cse-ai|cse-ds|ఈసీఈ|ఈసిఈ|ईसीई|సిఎస్ఇ|సీఎస్ఈ|सीएसई|ఐటీ|आईटी)\s*[-–]?\s*([1-9]|[a-e])\b/i.test(cleanQ);
  const sectionHits = hasDeptAndNum ? matchSectionsList(allSections, question) : [];
  if (sectionHits.length > 0) {
    const sec = sectionHits[0];
    const linkedRoom = allRooms.find(rm => rm.room_code.toLowerCase() === String(sec.room_code).toLowerCase()) || null;
    const route = linkedRoom ? calculateRoute({ gate, destinationRoomId: linkedRoom.id }) : { ok: false };
    return res.json({
      verified: true,
      matchType: 'section',
      entity: {
        sectionId: sec.id,
        sectionLabel: sec.section_label,
        departmentCode: sec.department_code,
        sectionNumber: sec.section_number,
        yearLabel: sec.year_label,
        roomId: linkedRoom ? linkedRoom.id : null,
        roomCode: sec.room_code,
        roomName: `${sec.section_label} Classroom`,
        buildingName: sec.building_name,
        floorLabel: sec.floor_label,
        map2dPlaceId: sec.map2d_place_id,
        map3dTarget: sec.map3d_target || sec.room_code,
      },
      distanceMeters: route.ok ? route.distanceMeters : null,
      estimatedMinutes: route.ok ? route.estimatedMinutes : null,
      provider: process.env.AI_API_KEY ? 'configured-llm+db' : 'verified-db-only',
    });
  }

  // Check faculty member match next
  const matchedFaculty = staff.find(s => {
    const parts = s.full_name.toLowerCase().replace(/dr\.|prof\./g, '').trim().split(/\s+/);
    return parts.some(p => p.length > 2 && q.includes(p));
  });
  if (matchedFaculty) {
    const route = calculateRoute({ gate, destinationRoomId: matchedFaculty.room_id });
    return res.json({
      verified: true,
      matchType: 'faculty',
      entity: {
        name: matchedFaculty.full_name,
        designation: matchedFaculty.designation,
        roomId: matchedFaculty.room_id,
        roomCode: matchedFaculty.room_code,
        roomName: matchedFaculty.room_name,
        buildingName: matchedFaculty.building_name,
        floorLabel: matchedFaculty.floor_label,
      },
      distanceMeters: route.ok ? route.distanceMeters : null,
      estimatedMinutes: route.ok ? route.estimatedMinutes : null,
      provider: process.env.AI_API_KEY ? 'configured-llm+db' : 'verified-db-only',
    });
  }

  // Exact keyword mapping to verified records
  const keywordRules = [
    { keys: ['staff room', 'staffroom', 'faculty room', 'a-12'], match: r => r.room_code === 'A-12' },
    { keys: ["men's washroom", 'mens washroom', 'gents washroom', 'boys washroom', 'c-02'], match: r => r.room_code === 'C-02' },
    { keys: ["women's washroom", 'womens washroom', 'ladies washroom', 'girls washroom', 'c-03'], match: r => r.room_code === 'C-03' },
    { keys: ['administration room', 'admin room', 'c wing 1st', 'c-wing 1st', 'c-12'], match: r => r.room_code === 'C-12' },
    { keys: ['d-wing library', 'd wing library', '2nd floor library', 'd-22'], match: r => r.room_code === 'D-22' },
    { keys: ['principal'], match: r => r.room_code === 'A-01' },
    { keys: ['admin', 'admission', 'office'], match: r => r.room_code === 'A-01' },
    { keys: ['exam', 'hall ticket', 'controller'], match: r => r.room_code === 'C-01' },
    { keys: ['library', 'book', 'dhara'], match: r => r.room_code === 'C-20' },
    { keys: ['medical', 'clinic', 'hospital', 'first aid', 'doctor'], match: r => r.room_code === 'A-MED' },
    { keys: ['security', 'guard', 'reception', 'help desk', 'helpdesk'], match: r => r.room_code === 'A-02' },
    { keys: ['annaporna', 'canteen', 'food', 'lunch', 'eat'], match: r => r.room_code === 'AC-01' },
    { keys: ['food bite', 'snack'], match: r => r.room_code === 'FB-01' },
    { keys: ['parking', 'bike', 'car'], match: r => r.room_code === 'P-01' },
    { keys: ['cse', 'computer science'], match: r => r.room_code === 'E-11' },
    { keys: ['idea lab', 'aicte', 'e-02'], match: r => r.room_code === 'E-02' },
    { keys: ['a-22', 'dassault', 'coe'], match: r => r.room_code === 'A-22' },
    { keys: ['mechanical', 'mech'], match: r => r.room_code === 'D-01' },
    { keys: ['sagara', 'ai&ds', 'ai & ds', 'data science'], match: r => r.room_code === 'SA-01' },
    { keys: ['darithri', 'dh', 'it department', 'mca'], match: r => r.room_code === 'DA-206' },
    { keys: ['washroom', 'restroom', 'toilet'], match: r => r.room_type === 'washroom' },
    { keys: ['seminar', 'auditorium', 'akcnb'], match: r => r.room_code === 'C-31' },
    { keys: ['placement', 'crt'], match: r => r.room_code === 'C-11' },
    { keys: ['hostel'], match: r => r.room_code === 'GH-01' },
    { keys: ['sport', 'basketball', 'volleyball', 'court'], match: r => r.room_code === 'SC-01' },
    { keys: ['pharmacy', 'vipt'], match: r => r.room_code === 'VP-01' },
    { keys: ['bs&h', 'bsh', 'humanities'], match: r => r.room_code === 'BSH-01' },
  ];

  let matchedRoom = null;
  for (const rm of allRooms) {
    if (q.includes(rm.room_code.toLowerCase())) {
      matchedRoom = rm;
      break;
    }
  }
  if (!matchedRoom) {
    for (const rule of keywordRules) {
      if (rule.keys.some(k => q.includes(k))) {
        matchedRoom = allRooms.find(rule.match) || null;
        if (matchedRoom) break;
      }
    }
  }
  if (!matchedRoom) {
    // Soft match room name tokens
    const tokens = q.split(/\W+/).filter(t => t.length > 3);
    matchedRoom = allRooms.find(rm => tokens.some(t => rm.name.toLowerCase().includes(t))) || null;
  }

  if (!matchedRoom) {
    // Check full 326-room + 18-block fuzzy catalog (DA-303, DB-303, typos & nearest matches!)
    const fHits = fuzzyFindCampusLocations(question, { limit: 4 });
    if (fHits.length > 0) {
      const top = fHits[0];
      const map2d = (blk, code) => {
        if (code === 'A-12') return 'mb_staff_room';
        if (code === 'C-02') return 'mb_mens_washroom';
        if (code === 'C-03') return 'mb_womens_washroom';
        if (code === 'C-12') return 'mb_admin_room';
        if (code === 'D-22') return 'mb_dwing_library';
        if (blk === 'new_block') return 'new_block';
        if (blk === 'dharithri') return 'dharithri';
        return 'main_block';
      };
      return res.json({
        verified: true,
        exact: top.exact,
        matchType: 'room',
        entity: {
          roomId: null,
          roomCode: top.code,
          roomName: top.name,
          buildingName: top.building_name,
          floorLabel: top.floor_label,
          wing: top.wing,
          departmentName: top.dept,
          description: top.desc,
          map2dPlaceId: map2d(top.block, top.kind === 'room' ? top.code : undefined),
          map3dTarget: top.kind === 'room' ? top.code : top.name,
        },
        alternatives: fHits.slice(1).map(h => ({
          code: h.code,
          name: h.name,
          buildingName: h.building_short,
          floorLabel: h.floor_label,
          map2dPlaceId: map2d(h.block, h.kind === 'room' ? h.code : undefined),
          map3dTarget: h.kind === 'room' ? h.code : h.name,
        })),
        distanceMeters: null,
        estimatedMinutes: null,
        provider: 'verified-full-catalog',
      });
    }
    return res.json({
      verified: false,
      helpDesk: reception,
      provider: 'verified-db-only',
    });
  }

  const route = calculateRoute({ gate, destinationRoomId: matchedRoom.id });
  return res.json({
    verified: true,
    matchType: 'room',
    entity: {
      roomId: matchedRoom.id,
      roomCode: matchedRoom.room_code,
      roomName: matchedRoom.name,
      buildingName: matchedRoom.building_name,
      floorLabel: matchedRoom.floor_label,
      departmentName: matchedRoom.department_name,
      description: matchedRoom.description,
    },
    distanceMeters: route.ok ? route.distanceMeters : null,
    estimatedMinutes: route.ok ? route.estimatedMinutes : null,
    provider: process.env.AI_API_KEY ? 'configured-llm+db' : 'verified-db-only',
  });
});

// Server-side TTS readiness endpoint (keys never sent to frontend)
app.post('/api/tts', (req, res) => {
  const configured = Boolean(process.env.TTS_API_KEY);
  res.json({
    configured,
    mode: configured ? 'server-api' : 'browser-speech-fallback',
    message: configured ? 'Server TTS provider active.' : 'No TTS_API_KEY set in server environment; using browser SpeechSynthesis.',
  });
});

// ---------------------------------------------------------------------------
// AUTHENTICATION (Secure bcrypt + HMAC token + RBAC)
// ---------------------------------------------------------------------------
app.post('/api/auth/login', (req, res) => {
  const { identifier, password, expectedRole } = req.body || {};
  if (!identifier || !password) {
    return res.status(400).json({ error: 'CREDENTIALS_REQUIRED' });
  }
  const key = String(identifier).trim().toLowerCase();
  const user = db.prepare(`
    SELECT u.*, d.name as department_name, d.code as department_code,
           r.room_code as staffroom_code, r.name as staffroom_name
    FROM users u
    LEFT JOIN departments d ON d.id = u.department_id
    LEFT JOIN rooms r ON r.id = u.staffroom_id
    WHERE LOWER(u.email) = ? OR LOWER(u.username) = ?
  `).get(key, key);

  if (!user || !bcrypt.compareSync(String(password), user.password_hash)) {
    return res.status(401).json({ error: 'INVALID_CREDENTIALS' });
  }
  if (!user.is_active) {
    return res.status(403).json({ error: 'ACCOUNT_DEACTIVATED' });
  }
  if (expectedRole && user.role !== expectedRole) {
    return res.status(403).json({ error: 'ACCESS_DENIED_ROLE' });
  }

  const token = signToken({ sub: user.id, role: user.role, email: user.email });
  logAudit({
    actorUserId: user.id,
    actorEmail: user.email,
    actorRole: user.role,
    action: 'USER_LOGIN',
    entityType: 'user',
    entityId: user.id,
  });

  const { password_hash, ...safeUser } = user;
  res.json({ token, user: safeUser });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

app.post('/api/auth/forgot-password', (req, res) => {
  const { email } = req.body || {};
  if (!email) return res.status(400).json({ error: 'EMAIL_REQUIRED' });
  logAudit({
    actorEmail: String(email).slice(0, 120),
    actorRole: 'anonymous',
    action: 'PASSWORD_RESET_REQUESTED',
    entityType: 'auth',
  });
  res.json({ ok: true, message: 'RESET_SENT' });
});

app.post('/api/auth/logout', (req, res) => {
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
// FACULTY PROTECTED APIS (role = faculty)
// ---------------------------------------------------------------------------
app.get('/api/faculty/dashboard', requireAuth, requireRole('faculty'), (req, res) => {
  const timetable = db.prepare(`
    SELECT t.*, r.room_code, r.name as room_name, b.name as building_name, f.label as floor_label
    FROM timetables t
    JOIN rooms r ON r.id = t.room_id
    JOIN buildings b ON b.id = r.building_id
    JOIN floors f ON f.id = r.floor_id
    WHERE t.faculty_id = ?
    ORDER BY CASE t.day_of_week WHEN 'Mon' THEN 1 WHEN 'Tue' THEN 2 WHEN 'Wed' THEN 3 WHEN 'Thu' THEN 4 WHEN 'Fri' THEN 5 ELSE 6 END, t.period_number
  `).all(req.user.id);

  const allocations = db.prepare(`
    SELECT a.*, r.room_code, r.name as room_name, r.room_type, r.capacity, b.name as building_name, f.label as floor_label
    FROM classroom_allocations a
    JOIN rooms r ON r.id = a.room_id
    JOIN buildings b ON b.id = r.building_id
    JOIN floors f ON f.id = r.floor_id
    WHERE a.faculty_id = ?
    ORDER BY a.allocation_type
  `).all(req.user.id);

  const requests = db.prepare(`
    SELECT * FROM requests
    WHERE submitted_by_user_id = ?
    ORDER BY created_at DESC
  `).all(req.user.id);

  const availableRooms = db.prepare(`
    SELECT r.id, r.room_code, r.name, r.room_type, b.name as building_name, f.label as floor_label
    FROM rooms r
    JOIN buildings b ON b.id = r.building_id
    JOIN floors f ON f.id = r.floor_id
    WHERE r.room_type IN ('classroom', 'lab', 'seminar', 'staffroom')
    ORDER BY b.code, f.floor_number, r.room_code
  `).all();

  res.json({ profile: req.user, timetable, allocations, requests, availableRooms });
});

app.post('/api/faculty/requests', requireAuth, requireRole('faculty'), (req, res) => {
  const { requestType, title, details, reason } = req.body || {};
  if (!['classroom_change', 'period_change'].includes(requestType)) {
    return res.status(400).json({ error: 'Invalid request type' });
  }
  if (!reason || String(reason).trim().length < 4) {
    return res.status(400).json({ error: 'Please provide a reason.' });
  }
  const id = `req-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  db.prepare(`
    INSERT INTO requests (id, request_type, submitted_by_user_id, submitted_by_name, submitted_by_role, title, details_json, reason, status)
    VALUES (?, ?, ?, ?, 'faculty', ?, ?, ?, 'pending')
  `).run(
    id,
    requestType,
    req.user.id,
    req.user.full_name,
    String(title || 'Faculty Change Request').slice(0, 160),
    JSON.stringify(details || {}),
    String(reason).slice(0, 500)
  );
  logAudit({
    actorUserId: req.user.id,
    actorEmail: req.user.email,
    actorRole: req.user.role,
    action: 'FACULTY_REQUEST_SUBMITTED',
    entityType: 'request',
    entityId: id,
    details: { requestType, title },
  });
  const created = db.prepare(`SELECT * FROM requests WHERE id = ?`).get(id);
  res.status(201).json({ request: created });
});

// ---------------------------------------------------------------------------
// MANAGEMENT PROTECTED APIS (role = management)
// Strictly serves Smart Campus Control stats + 4 sections + Audit Log
// ---------------------------------------------------------------------------
app.get('/api/management/stats', requireAuth, requireRole('management'), (req, res) => {
  const buildings = db.prepare(`SELECT COUNT(*) as c FROM buildings WHERE is_active = 1`).get().c;
  const rooms = db.prepare(`SELECT COUNT(*) as c FROM rooms`).get().c;
  const pathReports = db.prepare(`
    SELECT COUNT(*) as c FROM requests WHERE request_type = 'blocked_path' OR status = 'pending' AND request_type = 'map_correction'
  `).get().c;
  const blockedPaths = db.prepare(`SELECT COUNT(DISTINCT label) as c FROM nav_edges WHERE status != 'available'`).get().c;
  const pendingRequests = db.prepare(`SELECT COUNT(*) as c FROM requests WHERE status = 'pending'`).get().c;
  const activeFaculty = db.prepare(`SELECT COUNT(*) as c FROM users WHERE role = 'faculty' AND is_active = 1`).get().c;

  res.json({
    buildings,
    rooms,
    pathReports: pathReports + blockedPaths,
    pendingRequests,
    blockedPaths,
    activeFaculty,
  });
});

// SECTION 1: Campus Map Management
app.get('/api/management/map', requireAuth, requireRole('management'), (req, res) => {
  const buildings = db.prepare(`SELECT * FROM buildings ORDER BY code`).all();
  const floors = db.prepare(`SELECT * FROM floors ORDER BY building_id, floor_number`).all();
  const departments = db.prepare(`SELECT * FROM departments ORDER BY code`).all();
  const rooms = db.prepare(`
    SELECT r.*, b.name as building_name, f.label as floor_label, f.floor_number
    FROM rooms r
    JOIN buildings b ON b.id = r.building_id
    JOIN floors f ON f.id = r.floor_id
    ORDER BY b.code, f.floor_number, r.room_code
  `).all();
  res.json({ buildings, floors, departments, rooms });
});

app.post('/api/management/buildings', requireAuth, requireRole('management'), (req, res) => {
  const { code, name, subtitle, category = 'academic', x = 500, y = 340, width = 100, height = 70, totalFloors = 1, colorHex = '#652B35' } = req.body || {};
  if (!code || !name) return res.status(400).json({ error: 'Code and name are required' });
  const id = `bldg-${String(code).toLowerCase().replace(/[^a-z0-9]/g, '')}-${Date.now().toString(36)}`;
  const flId = `fl-${id}-0`;
  const hubId = `hub-${id}-0`;
  const entId = `ent-${id}`;

  db.exec('BEGIN TRANSACTION;');
  try {
    db.prepare(`
      INSERT INTO buildings (id, code, name, subtitle, category, x, y, width, height, total_floors, color_hex, entrance_node_id, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `).run(id, String(code).toUpperCase().slice(0, 8), String(name).slice(0, 80), String(subtitle || ''), category, Number(x), Number(y), Number(width), Number(height), Math.max(1, Number(totalFloors)), colorHex, entId);

    for (let i = 0; i < Math.max(1, Number(totalFloors)); i++) {
      const fId = `fl-${id}-${i}`;
      const label = i === 0 ? 'Ground Floor' : i === 1 ? '1st Floor' : i === 2 ? '2nd Floor' : i === 3 ? '3rd Floor' : `${i}th Floor`;
      db.prepare(`INSERT INTO floors (id, building_id, floor_number, label) VALUES (?, ?, ?, ?)`).run(fId, id, i, label);
      db.prepare(`INSERT INTO nav_nodes (id, building_id, floor_id, label, node_type, x, y, z) VALUES (?, ?, ?, ?, 'corridor', ?, ?, ?)`).run(`hub-${id}-${i}`, id, fId, `${name} ${label}`, Number(x) + Number(width) / 2, Number(y) + Number(height) / 2, i);
    }
    db.prepare(`INSERT INTO nav_nodes (id, building_id, floor_id, label, node_type, x, y, z) VALUES (?, ?, ?, ?, 'entrance', ?, ?, 0)`).run(entId, id, flId, `${name} Entrance`, Number(x) + Number(width) / 2, Number(y) + Number(height));
    const e1 = `e-auto-${Date.now()}-1`, e2 = `e-auto-${Date.now()}-2`;
    db.prepare(`INSERT INTO nav_edges (id, from_node_id, to_node_id, path_type, label, distance, accessible, status) VALUES (?, ?, ?, 'entrance', ?, 18, 1, 'available')`).run(e1, entId, hubId, `${name} Entry`);
    db.prepare(`INSERT INTO nav_edges (id, from_node_id, to_node_id, path_type, label, distance, accessible, status) VALUES (?, ?, ?, 'entrance', ?, 18, 1, 'available')`).run(e2, hubId, entId, `${name} Entry`);
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    return res.status(400).json({ error: err.message });
  }

  logAudit({ actorUserId: req.user.id, actorEmail: req.user.email, actorRole: req.user.role, action: 'BUILDING_CREATED', entityType: 'building', entityId: id, details: { code, name } });
  res.status(201).json({ building: db.prepare(`SELECT * FROM buildings WHERE id = ?`).get(id) });
});

app.put('/api/management/buildings/:id', requireAuth, requireRole('management'), (req, res) => {
  const { id } = req.params;
  const existing = db.prepare(`SELECT * FROM buildings WHERE id = ?`).get(id);
  if (!existing) return res.status(404).json({ error: 'Building not found' });
  const { name, subtitle, x, y, width, height, color_hex } = req.body || {};
  db.prepare(`
    UPDATE buildings SET name = ?, subtitle = ?, x = ?, y = ?, width = ?, height = ?, color_hex = ? WHERE id = ?
  `).run(
    name ?? existing.name,
    subtitle ?? existing.subtitle,
    x !== undefined ? Number(x) : existing.x,
    y !== undefined ? Number(y) : existing.y,
    width !== undefined ? Number(width) : existing.width,
    height !== undefined ? Number(height) : existing.height,
    color_hex ?? existing.color_hex,
    id
  );
  logAudit({ actorUserId: req.user.id, actorEmail: req.user.email, actorRole: req.user.role, action: 'BUILDING_UPDATED', entityType: 'building', entityId: id, details: req.body });
  res.json({ building: db.prepare(`SELECT * FROM buildings WHERE id = ?`).get(id) });
});

app.post('/api/management/rooms', requireAuth, requireRole('management'), (req, res) => {
  const { building_id, floor_id, room_code, name, room_type = 'classroom', department_id = null, description = '', capacity = 60, side_hint = 'ahead' } = req.body || {};
  if (!building_id || !floor_id || !room_code || !name) {
    return res.status(400).json({ error: 'Building, floor, room code, and name are required.' });
  }
  const bldg = db.prepare(`SELECT * FROM buildings WHERE id = ?`).get(building_id);
  const flr = db.prepare(`SELECT * FROM floors WHERE id = ?`).get(floor_id);
  if (!bldg || !flr) return res.status(400).json({ error: 'Invalid building or floor' });

  const id = `rm-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  const nodeId = `nd-${String(room_code).toLowerCase().replace(/[^a-z0-9]/g, '-')}-${Date.now().toString(36).slice(-3)}`;
  const rx = bldg.x + 18, ry = bldg.y + 20;

  try {
    db.prepare(`INSERT INTO nav_nodes (id, building_id, floor_id, label, node_type, x, y, z) VALUES (?, ?, ?, ?, 'room', ?, ?, ?)`).run(nodeId, building_id, floor_id, `${room_code} — ${name}`, rx + 26, ry + 18, flr.floor_number);
    db.prepare(`
      INSERT INTO rooms (id, building_id, floor_id, room_code, name, room_type, department_id, description, capacity, x, y, width, height, side_hint, node_id, is_quick_destination)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 60, 36, ?, ?, 0)
    `).run(id, building_id, floor_id, String(room_code).toUpperCase().trim(), String(name).trim(), room_type, department_id || null, description, Number(capacity || 60), rx, ry, side_hint, nodeId);

    const hub = db.prepare(`SELECT id FROM nav_nodes WHERE building_id = ? AND floor_id = ? AND node_type = 'corridor' LIMIT 1`).get(building_id, floor_id);
    if (hub) {
      db.prepare(`INSERT INTO nav_edges (id, from_node_id, to_node_id, path_type, label, distance, accessible, status, direction_hint) VALUES (?, ?, ?, 'corridor', ?, 12, 1, 'available', ?)`).run(`e-${Date.now()}-a`, hub.id, nodeId, `Corridor to ${room_code}`, side_hint);
      db.prepare(`INSERT INTO nav_edges (id, from_node_id, to_node_id, path_type, label, distance, accessible, status, direction_hint) VALUES (?, ?, ?, 'corridor', ?, 12, 1, 'available')`).run(`e-${Date.now()}-b`, nodeId, hub.id, `Corridor to ${room_code}`);
    }
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }

  logAudit({ actorUserId: req.user.id, actorEmail: req.user.email, actorRole: req.user.role, action: 'ROOM_CREATED', entityType: 'room', entityId: id, details: { room_code, name } });
  res.status(201).json({ room: db.prepare(`SELECT * FROM rooms WHERE id = ?`).get(id) });
});

app.put('/api/management/rooms/:id', requireAuth, requireRole('management'), (req, res) => {
  const existing = db.prepare(`SELECT * FROM rooms WHERE id = ?`).get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Room not found' });
  const { room_code, name, room_type, description, capacity, side_hint } = req.body || {};
  db.prepare(`
    UPDATE rooms SET room_code = ?, name = ?, room_type = ?, description = ?, capacity = ?, side_hint = ? WHERE id = ?
  `).run(
    room_code ? String(room_code).toUpperCase().trim() : existing.room_code,
    name ?? existing.name,
    room_type ?? existing.room_type,
    description ?? existing.description,
    capacity !== undefined ? Number(capacity) : existing.capacity,
    side_hint ?? existing.side_hint,
    req.params.id
  );
  logAudit({ actorUserId: req.user.id, actorEmail: req.user.email, actorRole: req.user.role, action: 'ROOM_UPDATED', entityType: 'room', entityId: req.params.id, details: req.body });
  res.json({ room: db.prepare(`SELECT * FROM rooms WHERE id = ?`).get(req.params.id) });
});

app.delete('/api/management/rooms/:id', requireAuth, requireRole('management'), (req, res) => {
  const existing = db.prepare(`SELECT * FROM rooms WHERE id = ?`).get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Room not found' });
  db.prepare(`DELETE FROM rooms WHERE id = ?`).run(req.params.id);
  logAudit({ actorUserId: req.user.id, actorEmail: req.user.email, actorRole: req.user.role, action: 'ROOM_DELETED', entityType: 'room', entityId: req.params.id, details: { room_code: existing.room_code } });
  res.json({ ok: true });
});

// SECTION 1B: Department + Section -> Room Number Assignments
app.get('/api/management/sections', requireAuth, requireRole('management'), (req, res) => {
  const sections = db.prepare(`SELECT * FROM sections ORDER BY department_code, section_number`).all();
  res.json({ sections });
});

app.post('/api/management/sections', requireAuth, requireRole('management'), (req, res) => {
  const {
    department_code, section_number, section_label, year_label = '',
    room_code, building_name = 'VIIT Main Block', floor_label = '1st Floor',
    map2d_place_id = 'main_block', map3d_target, aliases,
  } = req.body || {};
  if (!department_code || !section_number || !room_code) {
    return res.status(400).json({ error: 'Department, section number, and room code are required.' });
  }
  const dept = String(department_code).trim().toUpperCase();
  const num = String(section_number).trim();
  const label = String(section_label || `${dept} ${num}`).trim();
  const rc = String(room_code).trim().toUpperCase();
  const id = `sec-${dept.toLowerCase().replace(/[^a-z0-9]/g, '')}-${num.toLowerCase().replace(/[^a-z0-9]/g, '')}-${Date.now().toString(36).slice(-3)}`;
  const defaultAliases = `${dept.toLowerCase()} ${num},${dept.toLowerCase()}${num},${dept.toLowerCase()}-${num}`;
  db.prepare(`
    INSERT INTO sections (id, department_code, section_number, section_label, year_label, room_code, building_name, floor_label, map2d_place_id, map3d_target, aliases)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, dept, num, label, String(year_label || '').trim(),
    rc, String(building_name).trim(), String(floor_label).trim(),
    String(map2d_place_id).trim(), String(map3d_target || rc).trim().toUpperCase(),
    String(aliases || defaultAliases).trim()
  );
  logAudit({ actorUserId: req.user.id, actorEmail: req.user.email, actorRole: req.user.role, action: 'SECTION_CREATED', entityType: 'section', entityId: id, details: { label, room_code: rc } });
  res.status(201).json({ section: db.prepare(`SELECT * FROM sections WHERE id = ?`).get(id) });
});

app.put('/api/management/sections/:id', requireAuth, requireRole('management'), (req, res) => {
  const existing = db.prepare(`SELECT * FROM sections WHERE id = ?`).get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Section not found' });
  const {
    department_code, section_number, section_label, year_label,
    room_code, building_name, floor_label, map2d_place_id, map3d_target, aliases,
  } = req.body || {};
  const nextDept = department_code ? String(department_code).trim().toUpperCase() : existing.department_code;
  const nextNum = section_number ? String(section_number).trim() : existing.section_number;
  const nextRoom = room_code ? String(room_code).trim().toUpperCase() : existing.room_code;
  db.prepare(`
    UPDATE sections
    SET department_code = ?, section_number = ?, section_label = ?, year_label = ?,
        room_code = ?, building_name = ?, floor_label = ?, map2d_place_id = ?, map3d_target = ?, aliases = ?,
        updated_at = datetime('now')
    WHERE id = ?
  `).run(
    nextDept, nextNum,
    section_label !== undefined ? String(section_label).trim() : `${nextDept} ${nextNum}`,
    year_label !== undefined ? String(year_label).trim() : existing.year_label,
    nextRoom,
    building_name !== undefined ? String(building_name).trim() : existing.building_name,
    floor_label !== undefined ? String(floor_label).trim() : existing.floor_label,
    map2d_place_id !== undefined ? String(map2d_place_id).trim() : existing.map2d_place_id,
    map3d_target !== undefined ? String(map3d_target).trim().toUpperCase() : nextRoom,
    aliases !== undefined ? String(aliases).trim() : existing.aliases,
    existing.id
  );
  logAudit({ actorUserId: req.user.id, actorEmail: req.user.email, actorRole: req.user.role, action: 'SECTION_UPDATED', entityType: 'section', entityId: existing.id, details: { room_code: nextRoom } });
  res.json({ section: db.prepare(`SELECT * FROM sections WHERE id = ?`).get(existing.id) });
});

app.delete('/api/management/sections/:id', requireAuth, requireRole('management'), (req, res) => {
  const existing = db.prepare(`SELECT * FROM sections WHERE id = ?`).get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Section not found' });
  db.prepare(`DELETE FROM sections WHERE id = ?`).run(req.params.id);
  logAudit({ actorUserId: req.user.id, actorEmail: req.user.email, actorRole: req.user.role, action: 'SECTION_DELETED', entityType: 'section', entityId: req.params.id, details: { section_label: existing.section_label } });
  res.json({ ok: true });
});

// SECTION 2: Path Management
app.get('/api/management/paths', requireAuth, requireRole('management'), (req, res) => {
  // Group bidirectional pairs by label + endpoints for crisp management UI
  const raw = db.prepare(`
    SELECT e.*, n1.label as from_label, n2.label as to_label
    FROM nav_edges e
    JOIN nav_nodes n1 ON n1.id = e.from_node_id
    JOIN nav_nodes n2 ON n2.id = e.to_node_id
    WHERE e.path_type IN ('walkway', 'entrance', 'staircase', 'lift')
    ORDER BY e.status != 'available' DESC, e.path_type, e.label
  `).all();

  const seen = new Set();
  const paths = [];
  for (const e of raw) {
    const key = [e.from_node_id, e.to_node_id].sort().join('::');
    if (seen.has(key)) continue;
    seen.add(key);
    paths.push(e);
  }
  res.json({ paths });
});

app.put('/api/management/paths/:id', requireAuth, requireRole('management'), (req, res) => {
  const edge = db.prepare(`SELECT * FROM nav_edges WHERE id = ?`).get(req.params.id);
  if (!edge) return res.status(404).json({ error: 'Pathway not found' });
  const { status, status_note = '', accessible } = req.body || {};
  if (!['available', 'blocked', 'temporarily_unavailable'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }
  const newAcc = accessible !== undefined ? (accessible ? 1 : 0) : edge.accessible;
  // Update both directions consistently
  db.prepare(`
    UPDATE nav_edges SET status = ?, status_note = ?, accessible = ?
    WHERE (from_node_id = ? AND to_node_id = ?) OR (from_node_id = ? AND to_node_id = ?)
  `).run(status, String(status_note).slice(0, 200), newAcc, edge.from_node_id, edge.to_node_id, edge.to_node_id, edge.from_node_id);

  logAudit({
    actorUserId: req.user.id,
    actorEmail: req.user.email,
    actorRole: req.user.role,
    action: 'PATH_STATUS_UPDATED',
    entityType: 'nav_edge',
    entityId: edge.id,
    details: { label: edge.label, status, status_note, accessible: Boolean(newAcc) },
  });
  res.json({ ok: true, status });
});

// SECTION 3: Update Requests
app.get('/api/management/requests', requireAuth, requireRole('management'), (req, res) => {
  const requests = db.prepare(`SELECT * FROM requests ORDER BY CASE status WHEN 'pending' THEN 1 WHEN 'info_required' THEN 2 ELSE 3 END, created_at DESC`).all();
  res.json({ requests });
});

app.put('/api/management/requests/:id', requireAuth, requireRole('management'), (req, res) => {
  const existing = db.prepare(`SELECT * FROM requests WHERE id = ?`).get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Request not found' });
  const { status, admin_comment = '' } = req.body || {};
  if (!['pending', 'approved', 'rejected', 'info_required'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }

  db.exec('BEGIN TRANSACTION;');
  try {
    db.prepare(`
      UPDATE requests SET status = ?, admin_comment = ?, reviewed_by_id = ?, reviewed_by_name = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(status, String(admin_comment).slice(0, 400), req.user.id, req.user.full_name, existing.id);

    // Apply approved timetable/classroom changes to official DB!
    if (status === 'approved' && existing.request_type === 'classroom_change') {
      const details = JSON.parse(existing.details_json || '{}');
      if (details.timetableId && details.requestedRoomId) {
        db.prepare(`UPDATE timetables SET room_id = ? WHERE id = ?`).run(details.requestedRoomId, details.timetableId);
      }
    } else if (status === 'approved' && existing.request_type === 'period_change') {
      const details = JSON.parse(existing.details_json || '{}');
      if (details.timetableId && details.requestedTime && details.requestedTime.includes('-')) {
        const [st, et] = details.requestedTime.split('-').map(s => s.trim());
        db.prepare(`UPDATE timetables SET start_time = ?, end_time = ? WHERE id = ?`).run(st, et, details.timetableId);
      }
    }
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    return res.status(500).json({ error: err.message });
  }

  logAudit({
    actorUserId: req.user.id,
    actorEmail: req.user.email,
    actorRole: req.user.role,
    action: `REQUEST_${status.toUpperCase()}`,
    entityType: 'request',
    entityId: existing.id,
    details: { title: existing.title, admin_comment },
  });
  res.json({ request: db.prepare(`SELECT * FROM requests WHERE id = ?`).get(existing.id) });
});

// SECTION 4: Basic Staff Access + Audit Log
app.get('/api/management/staff', requireAuth, requireRole('management'), (req, res) => {
  const staff = db.prepare(`
    SELECT u.id, u.email, u.username, u.full_name, u.role, u.designation, u.employee_code,
           u.department_id, d.name as department_name, u.staffroom_id, r.room_code as staffroom_code,
           u.permissions, u.is_active, u.created_at
    FROM users u
    LEFT JOIN departments d ON d.id = u.department_id
    LEFT JOIN rooms r ON r.id = u.staffroom_id
    ORDER BY u.role DESC, u.full_name
  `).all();
  const auditLogs = db.prepare(`SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 40`).all();
  const departments = db.prepare(`SELECT * FROM departments ORDER BY code`).all();
  res.json({ staff, auditLogs, departments });
});

app.post('/api/management/staff', requireAuth, requireRole('management'), (req, res) => {
  const { full_name, email, username, password, designation, employee_code, department_id, role = 'faculty', permissions = 'timetable_read,request_submit' } = req.body || {};
  if (!full_name || !email || !password) {
    return res.status(400).json({ error: 'Name, email, and temporary password are required.' });
  }
  const safeRole = role === 'management' ? 'management' : 'faculty';
  const id = `usr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  const uname = (username || email.split('@')[0]).toLowerCase().trim();
  const hash = bcrypt.hashSync(String(password), 10);

  try {
    db.prepare(`
      INSERT INTO users (id, email, username, password_hash, full_name, role, designation, employee_code, department_id, permissions, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `).run(id, String(email).toLowerCase().trim(), uname, hash, String(full_name).trim(), safeRole, designation || 'Faculty Member', employee_code || `FAC-${Math.floor(Math.random() * 900 + 100)}`, department_id || null, permissions);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }

  logAudit({ actorUserId: req.user.id, actorEmail: req.user.email, actorRole: req.user.role, action: 'STAFF_CREATED', entityType: 'user', entityId: id, details: { email, role: safeRole } });
  const created = db.prepare(`SELECT id, email, username, full_name, role, designation, employee_code, department_id, permissions, is_active, created_at FROM users WHERE id = ?`).get(id);
  res.status(201).json({ user: created });
});

app.put('/api/management/staff/:id', requireAuth, requireRole('management'), (req, res) => {
  const existing = db.prepare(`SELECT * FROM users WHERE id = ?`).get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'User not found' });
  const { full_name, designation, is_active, permissions, role } = req.body || {};
  db.prepare(`
    UPDATE users SET full_name = ?, designation = ?, is_active = ?, permissions = ?, role = ? WHERE id = ?
  `).run(
    full_name ?? existing.full_name,
    designation ?? existing.designation,
    is_active !== undefined ? (is_active ? 1 : 0) : existing.is_active,
    permissions ?? existing.permissions,
    role === 'management' || role === 'faculty' ? role : existing.role,
    existing.id
  );
  logAudit({ actorUserId: req.user.id, actorEmail: req.user.email, actorRole: req.user.role, action: is_active === false || is_active === 0 ? 'STAFF_DEACTIVATED' : 'STAFF_UPDATED', entityType: 'user', entityId: existing.id, details: { email: existing.email, is_active, role } });
  res.json({ ok: true });
});

// Serve built frontend in production
const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (req, res) => {
    if (req.path.startsWith('/api')) return res.status(404).json({ error: 'API route not found' });
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`360° Smart Campus API listening on http://localhost:${PORT}`);
});
