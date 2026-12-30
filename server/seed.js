import bcrypt from 'bcryptjs';
import { db, initSchema } from './db.js';
import { DEFAULT_SECTIONS } from './sections-seed.js';

export function ensureSectionsSeeded() {
  initSchema();
  const c = db.prepare('SELECT COUNT(*) as c FROM sections').get().c;
  if (c > 0) return false;
  const ins = db.prepare(`
    INSERT INTO sections (id, department_code, section_number, section_label, year_label, room_code, building_name, floor_label, map2d_place_id, map3d_target, aliases)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const s of DEFAULT_SECTIONS) {
    ins.run(s.id, s.department_code, s.section_number, s.section_label, s.year_label, s.room_code, s.building_name, s.floor_label, s.map2d_place_id, s.map3d_target, s.aliases);
  }
  return true;
}

export function ensureMainBlockUpdates() {
  initSchema();
  const hasBldg = db.prepare('SELECT id FROM buildings WHERE id = ?').get('bldg-main');
  if (!hasBldg) return false;
  const specs = [
    ['rm-mb-c02', 'bldg-main', 'fl-mb-0', 'C-02', "Men's Washroom", 'washroom', null, "Main Block C-Wing Ground Floor Men's Washroom (replaced classroom C-02).", 12, 548, 304, 52, 32, 'ahead', 1, 'washroom', 0],
    ['rm-mb-c03', 'bldg-main', 'fl-mb-0', 'C-03', "Women's Washroom", 'washroom', null, "Main Block C-Wing Ground Floor Women's Washroom (replaced classroom C-03).", 12, 548, 398, 52, 32, 'ahead', 1, 'washroom', 0],
    ['rm-mb-a12', 'bldg-main', 'fl-mb-1', 'A-12', 'Faculty Staff Room', 'staffroom', null, 'Main Block A-Wing 1st Floor Faculty Staff Room (replaced classroom A-12).', 24, 474, 356, 68, 38, 'left', 1, 'staffroom', 1],
    ['rm-mb-c12', 'bldg-main', 'fl-mb-1', 'C-12', 'Administration Room', 'office', 'dept-adm', 'Main Block C-Wing 1st Floor Administration Room — records, admissions & office counter.', 24, 548, 304, 68, 38, 'ahead', 1, 'admin', 1],
    ['rm-mb-d22', 'bldg-main', 'fl-mb-2', 'D-22', 'Library (D-Wing, 2nd Floor)', 'library', null, 'Main Block D-Wing 2nd Floor Library — bookshelves, quiet reading tables & department reference section.', 120, 608, 304, 72, 40, 'right', 1, 'library', 2],
  ];
  const insertNode = db.prepare(`INSERT OR IGNORE INTO nav_nodes (id, building_id, floor_id, label, node_type, x, y, z) VALUES (?, ?, ?, ?, 'room', ?, ?, ?)`);
  const insertRoom = db.prepare(`
    INSERT OR IGNORE INTO rooms (id, building_id, floor_id, room_code, name, room_type, department_id, description, capacity, x, y, width, height, side_hint, node_id, is_quick_destination, quick_category)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertEdge = db.prepare(`INSERT OR IGNORE INTO nav_edges (id, from_node_id, to_node_id, path_type, label, distance, accessible, status, direction_hint) VALUES (?, ?, ?, 'corridor', ?, 12, 1, 'available', ?)`);

  let added = 0;
  for (const [id, bId, fId, code, name, type, deptId, desc, cap, x, y, w, h, side, isQuick, qCat, flNum] of specs) {
    if (db.prepare('SELECT id FROM rooms WHERE id = ?').get(id)) continue;
    const nodeId = `nd-${code.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
    insertNode.run(nodeId, bId, fId, `${code} — ${name}`, x + w / 2, y + h / 2, flNum);
    insertRoom.run(id, bId, fId, code, name, type, deptId, desc, cap, x, y, w, h, side, nodeId, isQuick, qCat);
    const hubId = `hub-mb-${flNum}`;
    if (db.prepare('SELECT id FROM nav_nodes WHERE id = ?').get(hubId)) {
      insertEdge.run(`e-upd-${code.toLowerCase()}-a`, hubId, nodeId, `Corridor to ${code}`, side);
      insertEdge.run(`e-upd-${code.toLowerCase()}-b`, nodeId, hubId, `Corridor to ${code}`, null);
    }
    added++;
  }
  return added > 0;
}

export function seedDatabase({ force = false } = {}) {
  initSchema();
  ensureSectionsSeeded();
  ensureMainBlockUpdates();
  const count = db.prepare('SELECT COUNT(*) as c FROM buildings').get().c;
  if (count > 0 && !force) {
    return false;
  }

  db.exec('BEGIN TRANSACTION;');
  try {
    if (force) {
      for (const table of [
        'audit_logs', 'helplines', 'requests', 'classroom_allocations',
        'timetables', 'users', 'rooms', 'nav_edges', 'nav_nodes',
        'floors', 'buildings', 'departments'
      ]) {
        db.exec(`DELETE FROM ${table};`);
      }
    }

    // 1. Departments (VIIT Duvvada real departments)
    const insertDept = db.prepare(`INSERT INTO departments (id, code, name, hod_name, email) VALUES (?, ?, ?, ?, ?)`);
    [
      ['dept-cse', 'CSE', 'Computer Science & Engineering', 'Dr. Ananya Rao', 'hod.cse@viit.edu.in'],
      ['dept-it', 'IT', 'Information Technology & MCA', 'Dr. Priya Nair', 'hod.it@viit.edu.in'],
      ['dept-me', 'ME', 'Mechanical Engineering', 'Dr. Vikram Reddy', 'hod.me@viit.edu.in'],
      ['dept-ece', 'ECE', 'Electronics & Communication Engineering', 'Dr. Srinivas Rao', 'hod.ece@viit.edu.in'],
      ['dept-aids', 'AI&DS', 'AI, Data Science & Cyber Security', 'Prof. Ramesh Kumar', 'hod.aids@viit.edu.in'],
      ['dept-bsh', 'BS&H', 'Basic Sciences & Humanities', 'Dr. Padma Lakshmi', 'hod.bsh@viit.edu.in'],
      ['dept-adm', 'ADMIN', 'Administration & Governance', 'Dr. Kavitha Sharma', 'admin@viit.edu.in'],
    ].forEach(d => insertDept.run(...d));

    // 2. Buildings mapped cleanly onto 1000 x 680 2D campus canvas (North-up aligned with VIIT Google Maps!)
    const insertBldg = db.prepare(`
      INSERT INTO buildings (id, code, name, subtitle, category, x, y, width, height, total_floors, color_hex, entrance_node_id, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);
    [
      ['bldg-main', 'MB', 'VIIT Main Block', 'Wings A–F · Admin, Library & Labs', 'academic', 460, 290, 225, 165, 4, '#788B62', 'ent-mb'],
      ['bldg-sagara', 'SB', 'Sagara Block', 'L-Shaped · AI & DS / CSE Wings SA & SB', 'academic', 540, 88, 195, 118, 5, '#788B62', 'ent-sb'],
      ['bldg-dharithri', 'DH', 'VIIT Darithri Block', 'G+4F · North DB / South DA Wings', 'academic', 108, 222, 110, 220, 5, '#657B55', 'ent-dh'],
      ['bldg-bsh', 'BS', "BS&H Department", 'Basic Sciences & Humanities Wing', 'academic', 70, 388, 92, 68, 2, '#C97957', 'ent-bsh'],
      ['bldg-mech', 'ML', 'Mechanical Labs', 'Workshops & Testing Bays', 'academic', 104, 468, 118, 72, 1, '#57534E', 'ent-ml'],
      ['bldg-vipt', 'VP', 'VIPT / Pharmacy', 'Northwest Pharmacy Institute', 'academic', 102, 76, 130, 82, 3, '#657B55', 'ent-vp'],
      ['bldg-annaporna', 'AC', 'Annaporna Canteen', 'C-Shaped Central Dining', 'amenities', 345, 228, 95, 68, 1, '#788B62', 'ent-ac'],
      ['bldg-foodbite', 'FB', 'Food Bite Canteen', 'East Wing Refreshments', 'amenities', 722, 298, 92, 66, 1, '#788B62', 'ent-fb'],
      ['bldg-parking', 'PK', 'Students Parking', 'Main Two/Four-Wheeler Lot', 'parking', 392, 518, 178, 72, 1, '#594F43', 'ent-pk'],
      ['bldg-sports', 'SC', 'Sports Courts', 'Basketball & Volleyball Courts', 'sports', 600, 496, 135, 82, 1, '#C97957', 'ent-sc'],
      ['bldg-hostel', 'GH', 'Girls Hostel', 'Campus Residential Block', 'amenities', 252, 62, 92, 56, 3, '#B6A58D', 'ent-gh'],
    ].forEach(b => insertBldg.run(...b));

    // 3. Floors
    const insertFloor = db.prepare(`INSERT INTO floors (id, building_id, floor_number, label) VALUES (?, ?, ?, ?)`);
    const floorLabel = (n) => {
      if (n === 0) return 'Ground Floor';
      if (n === 1) return '1st Floor';
      if (n === 2) return '2nd Floor';
      if (n === 3) return '3rd Floor';
      return `${n}th Floor`;
    };
    const floorSpecs = {
      'bldg-main': [0, 1, 2, 3],
      'bldg-sagara': [0, 1, 2, 3, 4],
      'bldg-dharithri': [0, 1, 2, 3, 4],
      'bldg-bsh': [0, 1],
      'bldg-mech': [0],
      'bldg-vipt': [0, 1, 2],
      'bldg-annaporna': [0],
      'bldg-foodbite': [0],
      'bldg-parking': [0],
      'bldg-sports': [0],
      'bldg-hostel': [0, 1, 2],
    };
    const shortCodeMap = {
      'bldg-main': 'mb', 'bldg-sagara': 'sb', 'bldg-dharithri': 'dh',
      'bldg-bsh': 'bs', 'bldg-mech': 'ml', 'bldg-vipt': 'vp',
      'bldg-annaporna': 'ac', 'bldg-foodbite': 'fb', 'bldg-parking': 'pk',
      'bldg-sports': 'sc', 'bldg-hostel': 'gh',
    };
    const flId = (bId, n) => `fl-${shortCodeMap[bId]}-${n}`;

    for (const [bId, nums] of Object.entries(floorSpecs)) {
      for (const n of nums) {
        insertFloor.run(flId(bId, n), bId, n, floorLabel(n));
      }
    }

    // 4. Nav Nodes (Outdoor roads/avenues aligned with VIIT Google Maps + Entrances + Indoor hubs/stairs/lifts)
    const insertNode = db.prepare(`
      INSERT INTO nav_nodes (id, building_id, floor_id, label, node_type, x, y, z)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    [
      // Primary QR Entry Gates!
      ['gate-main', null, null, 'Main Gate', 'gate', 636, 628, 0],
      ['gate-back', null, null, 'Back Gate', 'gate', 882, 168, 0],

      // Outdoor Road & Avenue Junctions
      ['plz-south-e', null, null, 'Main Gate Avenue', 'plaza', 590, 594, 0],
      ['plz-south-w', null, null, 'South Campus Road', 'plaza', 320, 588, 0],
      ['plz-west-s', null, null, 'West South Crossing', 'plaza', 262, 504, 0],
      ['plz-west-mid', null, null, 'Main Ground West Path', 'plaza', 262, 332, 0],
      ['plz-west-n', null, null, 'Central Avenue West', 'plaza', 262, 206, 0],
      ['plz-center-av', null, null, 'Central E–W Avenue', 'plaza', 462, 206, 0],
      ['plz-east-av', null, null, 'Sagara Junction', 'plaza', 756, 206, 0],
      ['plz-east-mid', null, null, 'East Campus Road', 'plaza', 844, 332, 0],
      ['plz-east-n', null, null, 'Back Gate Approach', 'plaza', 844, 186, 0],
      ['plz-east-s', null, null, 'South-East Road', 'plaza', 790, 514, 0],
      ['plz-mb-sw', null, null, 'Main Block SW Lawn', 'plaza', 442, 474, 0],
      ['plz-mb-nw', null, null, 'Main Block NW Plaza', 'plaza', 442, 276, 0],
      ['plz-mb-e', null, null, 'Main Block East Lane', 'plaza', 704, 332, 0],

      // Building Entrances
      ['ent-mb', 'bldg-main', 'fl-mb-0', 'Main Block Entrance (Wing A)', 'entrance', 506, 455, 0],
      ['ent-mb-n', 'bldg-main', 'fl-mb-0', 'Main Block North Entrance (Wing D/C)', 'entrance', 562, 290, 0],
      ['ent-mb-e', 'bldg-main', 'fl-mb-0', 'Main Block East Entrance (Wing E)', 'entrance', 685, 372, 0],
      ['ent-sb', 'bldg-sagara', 'fl-sb-0', 'Sagara Block Entrance (SA)', 'entrance', 610, 206, 0],
      ['ent-sb-e', 'bldg-sagara', 'fl-sb-0', 'Sagara Block East Gate Entry', 'entrance', 735, 168, 0],
      ['ent-dh', 'bldg-dharithri', 'fl-dh-0', 'Darithri Block Center Entrance', 'entrance', 218, 332, 0],
      ['ent-bsh', 'bldg-bsh', 'fl-bs-0', 'BS&H Department Entrance', 'entrance', 162, 422, 0],
      ['ent-ml', 'bldg-mech', 'fl-ml-0', 'Mechanical Labs Entrance', 'entrance', 222, 504, 0],
      ['ent-vp', 'bldg-vipt', 'fl-vp-0', 'VIPT / Pharmacy Entrance', 'entrance', 232, 128, 0],
      ['ent-ac', 'bldg-annaporna', 'fl-ac-0', 'Annaporna Canteen Entrance', 'entrance', 392, 296, 0],
      ['ent-fb', 'bldg-foodbite', 'fl-fb-0', 'Food Bite Canteen Entrance', 'entrance', 722, 332, 0],
      ['ent-pk', 'bldg-parking', 'fl-pk-0', 'Students Parking Entry', 'entrance', 480, 518, 0],
      ['ent-sc', 'bldg-sports', 'fl-sc-0', 'Sports Courts Entry', 'entrance', 655, 496, 0],
      ['ent-gh', 'bldg-hostel', 'fl-gh-0', 'Girls Hostel Entrance', 'entrance', 298, 118, 0],
    ].forEach(n => insertNode.run(...n));

    const insertEdge = db.prepare(`
      INSERT INTO nav_edges (id, from_node_id, to_node_id, path_type, label, distance, accessible, status, status_note, direction_hint)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    let edgeSeq = 1;
    const addBiEdge = (a, b, pathType, label, distance, accessible = 1, status = 'available', note = null, hint = null) => {
      insertEdge.run(`e-${edgeSeq++}`, a, b, pathType, label, distance, accessible, status, note, hint);
      insertEdge.run(`e-${edgeSeq++}`, b, a, pathType, label, distance, accessible, status, note, hint);
    };

    // Outdoor walkable road graph
    addBiEdge('gate-main', 'plz-south-e', 'walkway', 'Main Gate Entry Road', 58, 1);
    addBiEdge('plz-south-e', 'ent-pk', 'entrance', 'Students Parking Access', 110, 1);
    addBiEdge('plz-south-e', 'ent-sc', 'entrance', 'Sports Courts Lane', 100, 1);
    addBiEdge('plz-south-e', 'plz-east-s', 'walkway', 'East Gate Connector', 175, 1);
    addBiEdge('plz-south-e', 'plz-south-w', 'walkway', 'South Perimeter Road', 220, 1);
    addBiEdge('plz-south-w', 'plz-west-s', 'walkway', 'South-West Corner Road', 96, 1);
    addBiEdge('plz-west-s', 'ent-ml', 'entrance', 'Mechanical Labs Approach', 42, 1);
    addBiEdge('plz-west-s', 'ent-bsh', 'entrance', 'BS&H Walkway', 112, 1);
    addBiEdge('plz-west-s', 'plz-west-mid', 'walkway', 'West Campus Road', 148, 1);
    addBiEdge('plz-west-mid', 'ent-dh', 'entrance', 'Darithri Block Main Entry', 44, 1);
    addBiEdge('plz-west-mid', 'plz-west-n', 'walkway', 'Main Ground West Avenue', 118, 1);
    addBiEdge('plz-west-n', 'ent-vp', 'entrance', 'VIPT Lawn Walkway', 88, 1);
    addBiEdge('plz-west-n', 'ent-gh', 'entrance', 'Girls Hostel North Path', 96, 1);
    addBiEdge('plz-west-n', 'plz-center-av', 'walkway', 'Central E–W Avenue', 180, 1);
    addBiEdge('plz-center-av', 'ent-ac', 'entrance', 'Annaporna Canteen Path', 78, 1);
    addBiEdge('plz-center-av', 'plz-mb-nw', 'walkway', 'Main Block NW Approach', 68, 1);
    addBiEdge('plz-center-av', 'ent-sb', 'entrance', 'Sagara Block SA Approach', 130, 1);
    addBiEdge('plz-center-av', 'plz-east-av', 'walkway', 'North Academic Avenue', 240, 1);
    addBiEdge('plz-east-av', 'ent-sb', 'entrance', 'Sagara Block South Entry', 130, 1);
    addBiEdge('plz-east-av', 'ent-sb-e', 'entrance', 'Sagara East Approach', 54, 1);
    addBiEdge('plz-east-av', 'plz-east-n', 'walkway', 'East Avenue North', 88, 1);
    addBiEdge('gate-back', 'plz-east-n', 'walkway', 'Back Gate Entry Road', 42, 1);
    addBiEdge('plz-east-n', 'ent-sb-e', 'entrance', 'Sagara Block Back Gate Lane', 96, 1);
    addBiEdge('plz-east-n', 'plz-east-mid', 'walkway', 'East Campus Spine', 138, 1);
    addBiEdge('plz-east-mid', 'plz-mb-e', 'walkway', 'Main Block East Connector', 120, 1);
    addBiEdge('plz-east-mid', 'plz-east-s', 'walkway', 'East Perimeter Road', 165, 1);
    addBiEdge('plz-east-s', 'ent-sc', 'entrance', 'Courts East Path', 110, 1);
    addBiEdge('plz-mb-e', 'ent-fb', 'entrance', 'Food Bite Canteen Lane', 24, 1);
    addBiEdge('plz-mb-e', 'ent-mb-e', 'entrance', 'Main Block Wing E Entry', 48, 1);
    addBiEdge('plz-mb-nw', 'ent-mb-n', 'entrance', 'Main Block North Plaza', 115, 1);
    addBiEdge('plz-mb-nw', 'ent-ac', 'entrance', 'Annaporna Shortcut', 62, 1);
    addBiEdge('ent-pk', 'plz-mb-sw', 'walkway', 'Main Block SW Lawn Path', 62, 1);
    addBiEdge('plz-south-e', 'plz-mb-sw', 'walkway', 'Main Block Avenue', 148, 1);
    addBiEdge('plz-mb-sw', 'ent-mb', 'entrance', 'Main Block Wing A Steps', 68, 1);
    // One realistic maintenance notice so Path Management demonstrates live rerouting!
    addBiEdge('plz-west-mid', 'plz-mb-nw', 'walkway', 'Main Ground Diagonal Path (Maintenance)', 165, 1, 'temporarily_unavailable', 'Turf maintenance near athletics track');

    // Internal hubs, staircases, and lifts per building
    const bldgCenters = {
      'bldg-main': { cx: 572, cy: 372, sx: 492, sy: 372, lx: 652, ly: 372 },
      'bldg-sagara': { cx: 636, cy: 148, sx: 566, sy: 148, lx: 706, ly: 148 },
      'bldg-dharithri': { cx: 162, cy: 332, sx: 162, sy: 256, lx: 162, ly: 408 },
      'bldg-bsh': { cx: 116, cy: 422, sx: 92, sy: 440, lx: 142, ly: 440 },
      'bldg-mech': { cx: 162, cy: 504, sx: 162, sy: 504, lx: 162, ly: 504 },
      'bldg-vipt': { cx: 166, cy: 118, sx: 122, sy: 118, lx: 210, ly: 118 },
      'bldg-annaporna': { cx: 392, cy: 262, sx: 392, sy: 262, lx: 392, ly: 262 },
      'bldg-foodbite': { cx: 768, cy: 332, sx: 768, sy: 332, lx: 768, ly: 332 },
      'bldg-parking': { cx: 480, cy: 554, sx: 480, sy: 554, lx: 480, ly: 554 },
      'bldg-sports': { cx: 668, cy: 536, sx: 668, sy: 536, lx: 668, ly: 536 },
      'bldg-hostel': { cx: 298, cy: 90, sx: 270, sy: 90, lx: 326, ly: 90 },
    };

    for (const [bId, nums] of Object.entries(floorSpecs)) {
      const code = shortCodeMap[bId];
      const pos = bldgCenters[bId];
      for (const n of nums) {
        const fid = flId(bId, n);
        const hubId = `hub-${code}-${n}`;
        insertNode.run(hubId, bId, fid, `${code.toUpperCase()} ${floorLabel(n)} Corridor`, 'corridor', pos.cx, pos.cy, n);

        if (nums.length > 1) {
          const stId = `st-${code}-${n}`;
          const lfId = `lf-${code}-${n}`;
          insertNode.run(stId, bId, fid, `Staircase (${floorLabel(n)})`, 'staircase', pos.sx, pos.sy, n);
          insertNode.run(lfId, bId, fid, `Lift (${floorLabel(n)})`, 'lift', pos.lx, pos.ly, n);
          addBiEdge(hubId, stId, 'corridor', `${code.toUpperCase()} ${floorLabel(n)} to Staircase`, 12, 0);
          addBiEdge(hubId, lfId, 'corridor', `${code.toUpperCase()} ${floorLabel(n)} to Lift`, 14, 1);
          if (n > 0) {
            addBiEdge(`st-${code}-${n - 1}`, stId, 'staircase', `${code.toUpperCase()} Stairs (${floorLabel(n - 1)} ↔ ${floorLabel(n)})`, 18, 0);
            addBiEdge(`lf-${code}-${n - 1}`, lfId, 'lift', `${code.toUpperCase()} Lift (${floorLabel(n - 1)} ↔ ${floorLabel(n)})`, 14, 1);
          }
        }
      }
      if (bId === 'bldg-main') {
        addBiEdge('ent-mb', 'hub-mb-0', 'entrance', 'Main Block Wing A Lobby', 18, 1);
        addBiEdge('ent-mb-n', 'hub-mb-0', 'entrance', 'Main Block Wing D/C Lobby', 18, 1);
        addBiEdge('ent-mb-e', 'hub-mb-0', 'entrance', 'Main Block Wing E Lobby', 18, 1);
      } else if (bId === 'bldg-sagara') {
        addBiEdge('ent-sb', 'hub-sb-0', 'entrance', 'Sagara Block SA Lobby', 18, 1);
        addBiEdge('ent-sb-e', 'hub-sb-0', 'entrance', 'Sagara Block East Lobby', 18, 1);
      } else {
        const entNode = bId === 'bldg-bsh' ? 'ent-bsh' : `ent-${code}`;
        addBiEdge(entNode, `hub-${code}-0`, 'entrance', `${code.toUpperCase()} Main Lobby`, 16, 1);
      }
    }

    // 5. Verified VIIT Duvvada Rooms
    const insertRoom = db.prepare(`
      INSERT INTO rooms (
        id, building_id, floor_id, room_code, name, room_type, department_id, description,
        capacity, x, y, width, height, side_hint, node_id, is_quick_destination, quick_category
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const roomData = [
      // VIIT Main Block (Wings A–F)
      ['rm-mb-a01', 'bldg-main', 'fl-mb-0', 'A-01', "Principal's & Admin Office", 'office', 'dept-adm', 'Main Block A-Wing ground floor — Principal cabin, admissions & administrative desk.', 16, 474, 404, 72, 36, 'left', 1, 'principal'],
      ['rm-mb-sec', 'bldg-main', 'fl-mb-0', 'A-02', 'Security & Reception Desk', 'office', 'dept-adm', 'Main Block entrance help desk, visitor passes & 24/7 security office.', 12, 554, 404, 62, 36, 'right', 1, 'admin'],
      ['rm-mb-a03', 'bldg-main', 'fl-mb-0', 'A-03', 'Adv. Metal Forming & Acoustics Lab', 'lab', 'dept-me', 'Documented Room A-03 in Main Block — Advanced Metal Forming & Acoustics Lab.', 40, 474, 304, 68, 34, 'left', 0, 'classroom'],
      ['rm-mb-c01', 'bldg-main', 'fl-mb-0', 'C-01', 'Central Rotunda Lobby & Exam Cell', 'exam', 'dept-adm', 'Central spine connecting Wings A–F — Autonomous Examination Section.', 20, 548, 354, 68, 36, 'ahead', 1, 'exam'],
      ['rm-mb-c02', 'bldg-main', 'fl-mb-0', 'C-02', "Men's Washroom", 'washroom', null, "Main Block C-Wing Ground Floor Men's Washroom (replaced classroom C-02).", 12, 548, 304, 52, 32, 'ahead', 1, 'washroom'],
      ['rm-mb-c03', 'bldg-main', 'fl-mb-0', 'C-03', "Women's Washroom", 'washroom', null, "Main Block C-Wing Ground Floor Women's Washroom (replaced classroom C-03).", 12, 548, 398, 52, 32, 'ahead', 1, 'washroom'],
      ['rm-mb-d01', 'bldg-main', 'fl-mb-0', 'D-01', 'Mechanical HOD & Dept Office', 'hod', 'dept-me', 'NE D-Wing — Vignan Mechanical Department office & CAD center.', 18, 608, 304, 66, 34, 'right', 1, 'hod'],
      ['rm-mb-e02', 'bldg-main', 'fl-mb-0', 'E-02', 'AICTE IDEA Lab (VIIT)', 'lab', 'dept-cse', 'Documented Room E-02 — prototyping, 3D printing, CNC & IoT hub.', 48, 618, 404, 58, 36, 'right', 1, 'classroom'],
      ['rm-mb-gw', 'bldg-main', 'fl-mb-0', 'MB-GW', 'Main Block Washrooms', 'washroom', null, 'Accessible ground-floor restrooms beside central lobby.', 8, 550, 304, 52, 32, 'ahead', 1, 'washroom'],
      ['rm-mb-a11', 'bldg-main', 'fl-mb-1', 'A-11', 'ECE-A Classroom (2nd Yr)', 'classroom', 'dept-ece', 'SW A-Wing 1st floor lecture hall.', 66, 474, 404, 68, 38, 'left', 0, 'classroom'],
      ['rm-mb-a12', 'bldg-main', 'fl-mb-1', 'A-12', 'Faculty Staff Room', 'staffroom', null, 'Main Block A-Wing 1st Floor Faculty Staff Room (replaced classroom A-12).', 24, 474, 356, 68, 38, 'left', 1, 'staffroom'],
      ['rm-mb-c11', 'bldg-main', 'fl-mb-1', 'C-11', 'Placement & Training Cell', 'office', 'dept-adm', 'Central hub office for CRT & recruiter interviews.', 28, 548, 354, 68, 38, 'ahead', 1, 'admin'],
      ['rm-mb-c12', 'bldg-main', 'fl-mb-1', 'C-12', 'Administration Room', 'office', 'dept-adm', 'Main Block C-Wing 1st Floor Administration Room — records, admissions & office counter.', 24, 548, 304, 68, 38, 'ahead', 1, 'admin'],
      ['rm-mb-e11', 'bldg-main', 'fl-mb-1', 'E-11', 'CSE HOD Office & Staffroom', 'hod', 'dept-cse', 'Head of Department — CSE & faculty cabin (Dr. Ananya Rao).', 14, 608, 404, 68, 38, 'right', 1, 'staffroom'],
      ['rm-mb-d11', 'bldg-main', 'fl-mb-1', 'D-11', 'ME Classroom (3rd Yr)', 'classroom', 'dept-me', 'NE D-Wing Mechanical Engineering classroom.', 60, 608, 304, 68, 38, 'right', 0, 'classroom'],
      ['rm-mb-a22', 'bldg-main', 'fl-mb-2', 'A-22', 'Dassault 3D Experience COE', 'lab', 'dept-me', 'Documented Room A-22 — Dassault Systems 3D Experience Center of Excellence.', 60, 474, 404, 72, 38, 'left', 1, 'classroom'],
      ['rm-mb-lib', 'bldg-main', 'fl-mb-2', 'C-20', 'Vignan Dhara Central Library', 'library', null, 'Documented Main Block 2nd-floor central library with reading halls & digital section.', 180, 542, 304, 80, 44, 'ahead', 1, 'library'],
      ['rm-mb-d22', 'bldg-main', 'fl-mb-2', 'D-22', 'Library (D-Wing, 2nd Floor)', 'library', null, 'Main Block D-Wing 2nd Floor Library — bookshelves, quiet reading tables & department reference section.', 120, 608, 304, 72, 40, 'right', 1, 'library'],
      ['rm-mb-e21', 'bldg-main', 'fl-mb-2', 'E-21', 'CSE Coding & DBMS Lab', 'lab', 'dept-cse', 'SE E-Wing high-density computer programming lab.', 66, 608, 404, 68, 38, 'right', 0, 'classroom'],
      ['rm-mb-a31', 'bldg-main', 'fl-mb-3', 'A-31', 'ECE / EEE Seminar Room', 'seminar', 'dept-ece', 'A-Wing 3rd floor seminar room.', 120, 474, 404, 72, 38, 'left', 0, 'seminar'],
      ['rm-mb-c31', 'bldg-main', 'fl-mb-3', 'C-31', 'AKCNB / Central Seminar Hall', 'seminar', null, 'Multi-purpose institutional auditorium for symposiums & committee reviews.', 220, 544, 304, 84, 44, 'ahead', 1, 'seminar'],
      ['rm-mb-e31', 'bldg-main', 'fl-mb-3', 'E-31', 'CSE Staffroom & Project Lab', 'staffroom', 'dept-cse', 'Top-floor SE E-Wing faculty research & student project lab.', 60, 608, 404, 68, 38, 'right', 1, 'staffroom'],

      // Sagara Block (L-Shaped, SA & SB wings)
      ['rm-sb-01', 'bldg-sagara', 'fl-sb-0', 'SA-01', 'Sagara Block Lobby & Reception', 'office', 'dept-aids', 'Ground-floor entrance lobby of Sagara Block (SA North side).', 30, 552, 102, 74, 36, 'left', 1, 'other'],
      ['rm-sb-02', 'bldg-sagara', 'fl-sb-0', 'SB-02', 'Smart Computing Center (G)', 'lab', 'dept-aids', 'Air-conditioned desktop lab in Sagara Block SB East side.', 72, 650, 150, 72, 38, 'right', 0, 'classroom'],
      ['rm-sb-gw', 'bldg-sagara', 'fl-sb-0', 'SB-GW', 'Sagara Block Washrooms', 'washroom', null, 'Ground-floor restrooms near SA corridor.', 8, 650, 102, 64, 32, 'right', 0, 'washroom'],
      ['rm-sb-11', 'bldg-sagara', 'fl-sb-1', 'SA-11', 'AI & DS Classroom A', 'classroom', 'dept-aids', 'Digital-board AC smart classroom in Sagara Block SA 1st floor.', 66, 552, 102, 76, 38, 'left', 1, 'classroom'],
      ['rm-sb-12', 'bldg-sagara', 'fl-sb-1', 'SB-12', 'CSE (AI) Lab — Sagara Block', 'lab', 'dept-cse', 'Modern computing lab in Sagara Block SB East side.', 72, 646, 150, 74, 38, 'right', 0, 'classroom'],
      ['rm-sb-21', 'bldg-sagara', 'fl-sb-2', 'SA-21', 'CSE (Data Science) Classroom', 'classroom', 'dept-aids', '2nd-floor smart classroom in Sagara Block.', 66, 552, 102, 76, 38, 'left', 0, 'classroom'],
      ['rm-sb-22', 'bldg-sagara', 'fl-sb-2', 'SB-22', 'AI & DS Faculty Staffroom', 'staffroom', 'dept-aids', 'Faculty office for Prof. Ramesh Kumar & AI&DS faculty.', 16, 646, 150, 74, 38, 'right', 1, 'staffroom'],
      ['rm-sb-31', 'bldg-sagara', 'fl-sb-3', 'SA-31', 'AI & ML Research Lab', 'lab', 'dept-aids', 'Sagara Block 3rd floor research laboratory.', 60, 552, 102, 76, 38, 'left', 0, 'classroom'],
      ['rm-sb-41', 'bldg-sagara', 'fl-sb-4', 'SA-41', 'Sagara Seminar Hall', 'seminar', 'dept-aids', 'Top-floor seminar & review hall.', 120, 552, 102, 82, 40, 'ahead', 0, 'seminar'],

      // VIIT Darithri Block (North DB / South DA)
      ['rm-dh-01', 'bldg-dharithri', 'fl-dh-0', 'DB-01', 'Darithri North Lobby', 'facility', 'dept-bsh', 'North wing (DB) ground-floor lobby & notice board.', 20, 120, 236, 86, 40, 'left', 0, 'other'],
      ['rm-dh-da06', 'bldg-dharithri', 'fl-dh-0', 'DA-06', 'BS&H Faculty Staffroom', 'staffroom', 'dept-bsh', 'Darithri South side (DA) faculty & tutoring room.', 24, 120, 390, 86, 38, 'right', 1, 'staffroom'],
      ['rm-dh-101', 'bldg-dharithri', 'fl-dh-1', 'DB-101', '1st Year Section-A', 'classroom', 'dept-bsh', 'Darithri Block 1st floor North side (DB) classroom.', 66, 120, 236, 86, 40, 'left', 0, 'classroom'],
      ['rm-dh-102', 'bldg-dharithri', 'fl-dh-1', 'DB-102', 'Physics & Chemistry Lab', 'lab', 'dept-bsh', 'Foundational sciences lab on North side (DB).', 48, 120, 390, 86, 40, 'right', 0, 'classroom'],
      ['rm-dh-mca', 'bldg-dharithri', 'fl-dh-2', 'DB-201', 'MCA / CM-Skills Computer Lab', 'lab', 'dept-it', 'Documented CM-Skills Lab serving IT & MCA cohorts inside Darithri Block.', 72, 120, 236, 86, 42, 'left', 1, 'classroom'],
      ['rm-dh-it2', 'bldg-dharithri', 'fl-dh-2', 'DA-206', 'IT HOD & Staffroom (Dr. Priya Nair)', 'hod', 'dept-it', 'Information Technology Dept Office & Dr. Priya Nair cabin (South DA wing).', 20, 120, 390, 86, 40, 'right', 1, 'staffroom'],
      ['rm-dh-sem', 'bldg-dharithri', 'fl-dh-3', 'DB-301', 'Darithri Seminar Hall', 'seminar', 'dept-it', 'Documented seminar hall inside Darithri Block for workshops & placements.', 180, 120, 236, 86, 44, 'left', 1, 'seminar'],
      ['rm-dh-302', 'bldg-dharithri', 'fl-dh-3', 'DA-302', 'IT / MCA Lecture Hall', 'classroom', 'dept-it', '3rd-floor lecture classroom on South side (DA).', 60, 120, 390, 86, 40, 'right', 0, 'classroom'],
      ['rm-dh-305', 'bldg-dharithri', 'fl-dh-3', 'DA-305', 'Placement & CRT Hall', 'seminar', 'dept-adm', 'Darithri Block 3rd floor South side (DA) CRT room.', 90, 120, 336, 86, 40, 'ahead', 0, 'seminar'],
      ['rm-dh-401', 'bldg-dharithri', 'fl-dh-4', 'DB-401', '4th Floor Lecture Hall A', 'classroom', 'dept-it', 'Darithri Block 4th floor North side (DB) classroom.', 66, 120, 236, 86, 40, 'left', 0, 'classroom'],
      ['rm-dh-405', 'bldg-dharithri', 'fl-dh-4', 'DA-405', '4th Floor Research Lab', 'lab', 'dept-it', 'Darithri Block 4th floor South side (DA) research lab.', 56, 120, 390, 86, 40, 'right', 0, 'classroom'],

      // BS&H, Mechanical Labs, VIPT, Canteens, Medical, Parking, Sports, Hostel
      ['rm-bs-01', 'bldg-bsh', 'fl-bs-0', 'BSH-01', 'BS&H HOD Office', 'hod', 'dept-bsh', 'Basic Sciences & Humanities Department office.', 12, 82, 398, 68, 42, 'ahead', 1, 'hod'],
      ['rm-bs-11', 'bldg-bsh', 'fl-bs-1', 'BSH-11', 'English Language Lab', 'lab', 'dept-bsh', 'Communication skills & digital language lab.', 50, 82, 398, 68, 42, 'ahead', 0, 'classroom'],
      ['rm-ml-01', 'bldg-mech', 'fl-ml-0', 'ML-01', 'Mechanical Engineering Labs', 'lab', 'dept-me', 'Workshops, thermal & fluid mechanics testing bays.', 80, 118, 482, 92, 44, 'ahead', 1, 'classroom'],
      ['rm-vp-01', 'bldg-vipt', 'fl-vp-0', 'VP-01', 'VIPT Pharmacy Block', 'office', null, 'Vignan Institute of Pharmaceutical Technology — main lobby.', 40, 118, 92, 98, 48, 'ahead', 1, 'other'],
      ['rm-ac-01', 'bldg-annaporna', 'fl-ac-0', 'AC-01', 'Annaporna Canteen', 'canteen', null, 'Central C-shaped dining hall with meals, snacks & beverages.', 200, 355, 240, 74, 42, 'ahead', 1, 'canteen'],
      ['rm-fb-01', 'bldg-foodbite', 'fl-fb-0', 'FB-01', 'Food Bite Canteen', 'canteen', null, 'Refreshments & quick snacks beside Main Block D-Wing.', 90, 732, 310, 72, 42, 'ahead', 1, 'canteen'],
      ['rm-med-01', 'bldg-main', 'fl-mb-0', 'A-MED', 'Medical Room & First Aid', 'medical', null, 'Campus nurse station & emergency first aid (Main Block Wing A ground floor).', 8, 474, 356, 66, 36, 'left', 1, 'medical'],
      ['rm-pk-01', 'bldg-parking', 'fl-pk-0', 'P-01', "Vignan's Students Parking", 'parking', null, 'Primary south parking lot beside Main Gate.', 300, 408, 532, 146, 44, 'ahead', 1, 'parking'],
      ['rm-sc-01', 'bldg-sports', 'fl-sc-0', 'SC-01', 'Basketball & Sports Courts', 'facility', null, 'Outdoor basketball & volleyball courts southeast of Main Block.', 150, 616, 512, 102, 50, 'ahead', 1, 'other'],
      ['rm-gh-01', 'bldg-hostel', 'fl-gh-0', 'GH-01', 'Girls Hostel Reception', 'facility', null, 'Campus Girls Hostel visitor desk beside VIPT.', 20, 264, 72, 68, 36, 'ahead', 1, 'other'],
    ];

    for (const r of roomData) {
      const [id, bldgId, flrId, code, name, type, deptId, desc, cap, x, y, w, h, side, isQuick, quickCat] = r;
      const nodeId = `nd-${code.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
      const bShort = shortCodeMap[bldgId];
      const fNum = Number(flrId.split('-')[2]);
      insertNode.run(nodeId, bldgId, flrId, `${code} — ${name}`, 'room', x + w / 2, y + h / 2, fNum);
      insertRoom.run(id, bldgId, flrId, code, name, type, deptId, desc, cap, x, y, w, h, side, nodeId, isQuick, quickCat);
      addBiEdge(`hub-${bShort}-${fNum}`, nodeId, 'corridor', `Corridor to ${code}`, 12, 1, 'available', null, side);
    }

    // 6. Users (Faculty + Management with bcrypt hashes)
    const insertUser = db.prepare(`
      INSERT INTO users (id, email, username, password_hash, full_name, role, designation, employee_code, department_id, staffroom_id, permissions, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const facHash = bcrypt.hashSync('Faculty@123', 10);
    const admHash = bcrypt.hashSync('Admin@123', 10);

    [
      ['usr-fac-1', 'ananya.rao@viit.edu.in', 'ananya.rao', facHash, 'Dr. Ananya Rao', 'faculty', 'Professor & HOD (CSE)', 'FAC-101', 'dept-cse', 'rm-mb-e11', 'timetable_read,request_submit', 1],
      ['usr-fac-2', 'ramesh.k@viit.edu.in', 'ramesh.k', facHash, 'Prof. Ramesh Kumar', 'faculty', 'Associate Professor (AI&DS)', 'FAC-102', 'dept-aids', 'rm-sb-22', 'timetable_read,request_submit', 1],
      ['usr-fac-3', 'priya.nair@viit.edu.in', 'priya.nair', facHash, 'Dr. Priya Nair', 'faculty', 'Professor & HOD (IT/MCA)', 'FAC-103', 'dept-it', 'rm-dh-it2', 'timetable_read,request_submit', 1],
      ['usr-fac-4', 'vikram.r@viit.edu.in', 'vikram.r', facHash, 'Dr. Vikram Reddy', 'faculty', 'Professor & HOD (ME)', 'FAC-104', 'dept-me', 'rm-mb-d01', 'timetable_read,request_submit', 1],
      ['usr-adm-1', 'admin@viit.edu.in', 'viit.admin', admHash, 'Dr. Kavitha Sharma', 'management', 'System Administrator', 'ADM-001', 'dept-adm', 'rm-mb-a01', 'full_control', 1],
    ].forEach(u => insertUser.run(...u));

    // 7. Timetables
    const insertTT = db.prepare(`
      INSERT INTO timetables (id, faculty_id, day_of_week, period_number, start_time, end_time, subject, class_section, room_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    [
      ['tt-1', 'usr-fac-1', 'Mon', 1, '09:00', '09:55', 'Data Structures', 'CSE-II A', 'rm-sb-11'],
      ['tt-2', 'usr-fac-1', 'Mon', 3, '11:10', '12:05', 'DBMS & SQL Lab', 'CSE-III A', 'rm-mb-e21'],
      ['tt-3', 'usr-fac-1', 'Tue', 2, '09:55', '10:50', 'Algorithms Design', 'CSE-III B', 'rm-mb-e31'],
      ['tt-4', 'usr-fac-1', 'Tue', 4, '13:30', '15:20', 'AICTE IDEA Prototyping', 'CSE-IV A', 'rm-mb-e02'],
      ['tt-5', 'usr-fac-1', 'Wed', 1, '09:00', '09:55', 'Data Structures', 'CSE-II A', 'rm-sb-11'],
      ['tt-6', 'usr-fac-1', 'Wed', 3, '11:10', '12:05', 'Technical Seminar', 'CSE-IV', 'rm-mb-c31'],
      ['tt-7', 'usr-fac-1', 'Thu', 2, '09:55', '10:50', 'Algorithms Design', 'CSE-III B', 'rm-mb-e21'],
      ['tt-8', 'usr-fac-1', 'Thu', 4, '13:30', '15:20', 'AI & ML Lab', 'CSE-IV A', 'rm-sb-12'],
      ['tt-9', 'usr-fac-1', 'Fri', 1, '09:00', '09:55', 'Machine Learning', 'CSE-IV A', 'rm-sb-21'],
      ['tt-10', 'usr-fac-1', 'Fri', 3, '11:10', '12:05', 'Faculty Advisory', 'CSE-II A', 'rm-mb-e11'],
      ['tt-11', 'usr-fac-2', 'Mon', 2, '09:55', '10:50', 'Statistical Methods', 'AI&DS-II A', 'rm-sb-11'],
      ['tt-12', 'usr-fac-3', 'Tue', 1, '09:00', '09:55', 'Cloud Systems', 'IT-III A', 'rm-dh-mca'],
    ].forEach(t => insertTT.run(...t));

    // 8. Classroom Allocations
    const insertAlloc = db.prepare(`
      INSERT INTO classroom_allocations (id, faculty_id, room_id, allocation_type, academic_term, notes)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    [
      ['al-1', 'usr-fac-1', 'rm-mb-e11', 'advisory', '2026-27 Odd', 'CSE HOD Office & student counseling'],
      ['al-2', 'usr-fac-1', 'rm-mb-e21', 'lab', '2026-27 Odd', 'CSE Coding & DBMS Lab in-charge'],
      ['al-3', 'usr-fac-1', 'rm-mb-e02', 'primary', '2026-27 Odd', 'AICTE IDEA Lab mentor'],
      ['al-4', 'usr-fac-2', 'rm-sb-11', 'primary', '2026-27 Odd', 'Sagara Block smart classroom'],
      ['al-5', 'usr-fac-3', 'rm-dh-mca', 'lab', '2026-27 Odd', 'CM-Skills Computer Lab coordinator'],
    ].forEach(a => insertAlloc.run(...a));

    // 9. Sample Requests
    const insertReq = db.prepare(`
      INSERT INTO requests (id, request_type, submitted_by_user_id, submitted_by_name, submitted_by_role, title, details_json, reason, status, admin_comment, reviewed_by_id, reviewed_by_name)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    [
      [
        'req-1', 'classroom_change', 'usr-fac-1', 'Dr. Ananya Rao', 'faculty',
        'Shift Data Structures from SA-11 to E-21',
        JSON.stringify({ timetableId: 'tt-5', currentRoomCode: 'SA-11', requestedRoomId: 'rm-mb-e21', requestedRoomCode: 'E-21', day: 'Wed', period: 1 }),
        'Hands-on coding demonstration requires lab workstations.',
        'pending', null, null, null
      ],
      [
        'req-2', 'period_change', 'usr-fac-1', 'Dr. Ananya Rao', 'faculty',
        'Move Friday Period 3 Advisory to 14:30',
        JSON.stringify({ timetableId: 'tt-10', day: 'Fri', period: 3, currentTime: '11:10-12:05', requestedTime: '14:30-15:25', subject: 'Faculty Advisory' }),
        'Department accreditation review overlaps with Period 3.',
        'pending', null, null, null
      ],
      [
        'req-3', 'blocked_path', null, 'Campus Visitor Report', 'visitor',
        'Main Ground Diagonal Path closed for turf work',
        JSON.stringify({ edgeLabel: 'Main Ground Diagonal Path (Maintenance)', building: 'Main Ground' }),
        'Maintenance cones placed across the west athletics track crossing.',
        'pending', null, null, null
      ],
      [
        'req-4', 'classroom_change', 'usr-fac-3', 'Dr. Priya Nair', 'faculty',
        'Reserve DB-301 Darithri Seminar Hall',
        JSON.stringify({ currentRoomCode: 'DA-302', requestedRoomCode: 'DB-301', day: 'Tue', period: 1 }),
        'Guest lecture from industry partner requires seminar seating.',
        'approved', 'Confirmed for Tuesday session.', 'usr-adm-1', 'Dr. Kavitha Sharma'
      ],
      [
        'req-5', 'period_change', 'usr-fac-1', 'Dr. Ananya Rao', 'faculty',
        'Swap Mon Period 1 with Thu Period 1',
        JSON.stringify({ day: 'Mon', period: 1, requestedTime: 'Thu 09:00' }),
        'Attending faculty development workshop.',
        'rejected', 'Conflicts with AI&DS lab booking in Sagara Block.', 'usr-adm-1', 'Dr. Kavitha Sharma'
      ],
    ].forEach(r => insertReq.run(...r));

    // 10. Official Helpline Contacts (placeholder institutional numbers clearly labeled)
    const insertHelp = db.prepare(`
      INSERT INTO helplines (id, office_key, official_name, phone, location_text, room_id, hours, is_emergency, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    [
      ['hp-1', 'security', 'Security Office', '+91 891 275 0100', 'Main Block Wing A, Ground Floor (A-02)', 'rm-mb-sec', '24 × 7', 1, 1],
      ['hp-2', 'reception', 'Reception / Help Desk', '+91 891 275 0101', 'Main Block Wing A, Ground Floor (A-02)', 'rm-mb-sec', '08:00 AM – 06:00 PM', 0, 2],
      ['hp-3', 'admin', 'Administration Office', '+91 891 275 0102', 'Main Block Wing A, Ground Floor (A-01)', 'rm-mb-a01', '09:00 AM – 05:00 PM', 0, 3],
      ['hp-4', 'medical', 'Medical Assistance', '+91 891 275 0108', 'Main Block Wing A, Ground Floor (A-MED)', 'rm-med-01', '24 × 7 (On-call)', 1, 4],
    ].forEach(h => insertHelp.run(...h));

    // 11. Initial Audit Log
    const insertAudit = db.prepare(`
      INSERT INTO audit_logs (id, actor_user_id, actor_email, actor_role, action, entity_type, entity_id, details_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    [
      ['aud-1', 'usr-adm-1', 'admin@viit.edu.in', 'management', 'DATABASE_INITIALIZED', 'system', 'campus.db', JSON.stringify({ campus: 'VIIT Duvvada' })],
      ['aud-2', 'usr-adm-1', 'admin@viit.edu.in', 'management', 'PATH_STATUS_UPDATED', 'nav_edge', 'Main Ground Diagonal Path', JSON.stringify({ status: 'temporarily_unavailable' })],
      ['aud-3', 'usr-adm-1', 'admin@viit.edu.in', 'management', 'REQUEST_APPROVED', 'request', 'req-4', JSON.stringify({ room: 'DB-301' })],
    ].forEach(a => insertAudit.run(...a));

    db.exec('COMMIT;');
    return true;
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const force = process.argv.includes('--force');
  const seeded = seedDatabase({ force });
  console.log(seeded ? 'VIIT Duvvada database seeded successfully.' : 'Database already seeded (use --force to reset).');
}
