import { db } from './db.js';

function getFloorWord(n) {
  if (n === 0) return 'Ground Floor';
  if (n === 1) return '1st Floor';
  if (n === 2) return '2nd Floor';
  if (n === 3) return '3rd Floor';
  return `${n}th Floor`;
}

function runDijkstra({ startNodeId, endNodeId, accessibleOnly = false, avoidStairs = false }) {
  const nodes = db.prepare(`
    SELECT n.*, b.name as building_name, b.code as building_code, f.floor_number, f.label as floor_label
    FROM nav_nodes n
    LEFT JOIN buildings b ON b.id = n.building_id
    LEFT JOIN floors f ON f.id = n.floor_id
  `).all();

  const edges = db.prepare(`SELECT * FROM nav_edges`).all();
  const nodeMap = new Map(nodes.map(n => [n.id, n]));
  if (!nodeMap.has(startNodeId) || !nodeMap.has(endNodeId)) return null;

  const adj = new Map();
  for (const n of nodes) adj.set(n.id, []);

  for (const e of edges) {
    if (e.status !== 'available') continue;
    if (accessibleOnly && !e.accessible) continue;
    if (avoidStairs && e.path_type === 'staircase') continue;
    if (adj.has(e.from_node_id) && adj.has(e.to_node_id)) {
      adj.get(e.from_node_id).push(e);
    }
  }

  const dist = new Map([[startNodeId, 0]]);
  const prev = new Map();
  const visited = new Set();

  while (true) {
    let curr = null;
    let best = Infinity;
    for (const [id, d] of dist.entries()) {
      if (!visited.has(id) && d < best) {
        best = d;
        curr = id;
      }
    }
    if (curr === null || curr === endNodeId) break;
    visited.add(curr);

    for (const edge of adj.get(curr) || []) {
      const alt = best + edge.distance;
      if (alt < (dist.get(edge.to_node_id) ?? Infinity)) {
        dist.set(edge.to_node_id, alt);
        prev.set(edge.to_node_id, { nodeId: curr, edge });
      }
    }
  }

  if (!dist.has(endNodeId)) return null;

  const pathNodes = [];
  const pathEdges = [];
  let cursor = endNodeId;
  while (cursor !== startNodeId) {
    pathNodes.unshift(nodeMap.get(cursor));
    const link = prev.get(cursor);
    if (!link) break;
    pathEdges.unshift(link.edge);
    cursor = link.nodeId;
  }
  pathNodes.unshift(nodeMap.get(startNodeId));

  return { distance: Math.round(dist.get(endNodeId)), nodes: pathNodes, edges: pathEdges };
}

function buildSteps(result, destinationRoom, startGateLabel) {
  const steps = [];
  const { nodes, edges } = result;
  if (!nodes.length) return steps;

  steps.push({
    index: 1,
    kind: 'start',
    nodeId: nodes[0].id,
    floorNumber: nodes[0].floor_number ?? 0,
    buildingId: nodes[0].building_id,
    buildingName: startGateLabel,
    key: 'step_start',
    params: { start: startGateLabel },
    fallbackText: `Start at ${startGateLabel}.`,
  });

  let i = 0;
  while (i < edges.length) {
    const edge = edges[i];
    const fromN = nodes[i];
    const toN = nodes[i + 1];

    if (edge.path_type === 'walkway') {
      const pathLabels = [];
      while (i < edges.length && edges[i].path_type === 'walkway') {
        if (edges[i].label) pathLabels.push(edges[i].label);
        i++;
      }
      const endWalk = nodes[i];
      steps.push({
        index: steps.length + 1,
        kind: 'walk',
        nodeId: endWalk.id,
        floorNumber: endWalk.floor_number ?? 0,
        buildingId: endWalk.building_id,
        buildingName: endWalk.building_name || endWalk.label,
        key: 'step_walk',
        params: { path: pathLabels[0] || 'campus pathway', toward: endWalk.label },
        fallbackText: `Walk along ${pathLabels[0] || 'the campus pathway'} toward ${endWalk.label}.`,
      });
      continue;
    }

    if (edge.path_type === 'entrance' && !fromN.building_id && toN.building_id) {
      steps.push({
        index: steps.length + 1,
        kind: 'enter',
        nodeId: toN.id,
        floorNumber: toN.floor_number ?? 0,
        buildingId: toN.building_id,
        buildingName: toN.building_name,
        key: 'step_enter',
        params: { building: toN.building_name },
        fallbackText: `Enter ${toN.building_name}.`,
      });
      i++;
      continue;
    }

    if (edge.path_type === 'staircase' || edge.path_type === 'lift') {
      const mode = edge.path_type;
      while (i < edges.length && edges[i].path_type === mode) i++;
      const target = nodes[i];
      const floorText = getFloorWord(target.floor_number ?? 0);
      steps.push({
        index: steps.length + 1,
        kind: mode,
        nodeId: target.id,
        floorNumber: target.floor_number ?? 0,
        buildingId: target.building_id,
        buildingName: target.building_name,
        key: mode === 'lift' ? 'step_lift' : 'step_stairs',
        params: { floor: floorText, building: target.building_name },
        fallbackText: `Take the ${mode === 'lift' ? 'lift' : 'staircase'} to the ${floorText}.`,
      });
      continue;
    }

    if (toN.node_type === 'room') {
      const side = destinationRoom?.side_hint || edge.direction_hint || 'ahead';
      const sideKey = side === 'left' ? 'step_turn_left' : side === 'right' ? 'step_turn_right' : 'step_continue_ahead';
      steps.push({
        index: steps.length + 1,
        kind: 'turn',
        nodeId: fromN.id,
        floorNumber: fromN.floor_number ?? 0,
        buildingId: fromN.building_id,
        buildingName: fromN.building_name,
        key: sideKey,
        params: { floor: getFloorWord(toN.floor_number ?? 0) },
        fallbackText: side === 'left' ? 'Turn left and continue along the corridor.' : side === 'right' ? 'Turn right and continue along the corridor.' : 'Continue straight along the corridor.',
      });
      steps.push({
        index: steps.length + 1,
        kind: 'arrive',
        nodeId: toN.id,
        floorNumber: toN.floor_number ?? 0,
        buildingId: toN.building_id,
        buildingName: toN.building_name,
        key: 'step_arrive',
        params: { code: destinationRoom.room_code, name: destinationRoom.name },
        fallbackText: `Proceed to ${destinationRoom.name} (${destinationRoom.room_code}).`,
      });
      i++;
      continue;
    }

    i++;
  }

  return steps;
}

export function calculateRoute({ gate = 'main', destinationRoomId, accessibleOnly = false }) {
  const startNodeId = gate === 'back' ? 'gate-back' : 'gate-main';
  const startGateLabel = gate === 'back' ? 'Back Gate' : 'Main Gate';

  const room = db.prepare(`
    SELECT r.*, b.name as building_name, b.code as building_code, f.floor_number, f.label as floor_label,
           d.name as department_name, d.code as department_code
    FROM rooms r
    JOIN buildings b ON b.id = r.building_id
    JOIN floors f ON f.id = r.floor_id
    LEFT JOIN departments d ON d.id = r.department_id
    WHERE r.id = ? OR UPPER(r.room_code) = UPPER(?)
  `).get(destinationRoomId, destinationRoomId);

  if (!room || !room.node_id) {
    return { ok: false, error: 'DESTINATION_NOT_FOUND' };
  }

  const primary = runDijkstra({
    startNodeId,
    endNodeId: room.node_id,
    accessibleOnly,
    avoidStairs: accessibleOnly,
  });

  if (!primary) {
    return { ok: false, error: 'NO_ROUTE_AVAILABLE' };
  }

  const usesLift = primary.edges.some(e => e.path_type === 'lift');
  const usesStairs = primary.edges.some(e => e.path_type === 'staircase');

  let alternative = null;
  if (!accessibleOnly && (usesLift || usesStairs)) {
    const altRun = runDijkstra({
      startNodeId,
      endNodeId: room.node_id,
      accessibleOnly: usesStairs,
      avoidStairs: usesStairs,
    });
    if (altRun) {
      const altUsesLift = altRun.edges.some(e => e.path_type === 'lift');
      if (altUsesLift !== usesLift) {
        alternative = {
          distanceMeters: Math.max(20, Math.round(altRun.distance * 0.42)),
          estimatedMinutes: Math.max(1, Math.round((altRun.distance * 0.42) / 68)),
          verticalMode: altUsesLift ? 'lift' : 'staircase',
          nodes: altRun.nodes,
          edges: altRun.edges,
          steps: buildSteps(altRun, room, startGateLabel),
        };
      }
    }
  }

  const distanceMeters = Math.max(20, Math.round(primary.distance * 0.42));
  const estimatedMinutes = Math.max(1, Math.round(distanceMeters / 68));
  const blockedNotice = db.prepare(`
    SELECT id, label, path_type, status, status_note FROM nav_edges
    WHERE status != 'available' GROUP BY label
  `).all();

  return {
    ok: true,
    startGate: gate === 'back' ? 'back' : 'main',
    startGateLabel,
    destination: room,
    distanceMeters,
    estimatedMinutes,
    verticalMode: usesLift ? 'lift' : usesStairs ? 'staircase' : 'ground',
    nodes: primary.nodes,
    edges: primary.edges,
    steps: buildSteps(primary, room, startGateLabel),
    alternative,
    blockedPathsNotice: blockedNotice,
    floorSummary: `${room.building_name}, ${room.floor_label}, ${room.side_hint} side, ${room.room_code}`,
  };
}
