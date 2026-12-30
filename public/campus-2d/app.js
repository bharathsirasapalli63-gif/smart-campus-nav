/* VIIT Duvvada Interactive 2D Campus Navigation Engine */
(function () {
  const DATA = window.VIIT_MAP_DATA;
  const SVG_NS = "http://www.w3.org/2000/svg";

  // DOM refs
  const appShell = document.getElementById("appShell");
  const svg = document.getElementById("campusSvg");
  const viewportEl = document.getElementById("viewport");
  const layers = {
    base: document.getElementById("layerBase"),
    context: document.getElementById("layerContext"),
    landscapes: document.getElementById("layerLandscapes"),
    roads: document.getElementById("layerRoads"),
    walkways: document.getElementById("layerWalkways"),
    buildings: document.getElementById("layerBuildings"),
    details: document.getElementById("layerDetails"),
    route: document.getElementById("layerRoute"),
    labels: document.getElementById("layerLabels"),
    markers: document.getElementById("layerMarkers"),
  };
  const VB_W = DATA.meta.viewBox[2];
  const VB_H = DATA.meta.viewBox[3];

  const fromInput = document.getElementById("fromInput");
  const toInput = document.getElementById("toInput");
  const fromDropdown = document.getElementById("fromDropdown");
  const toDropdown = document.getElementById("toDropdown");
  const goBtn = document.getElementById("goBtn");
  const swapBtn = document.getElementById("swapBtn");
  const clearRouteBtn = document.getElementById("clearRouteBtn");
  const pickFromBtn = document.getElementById("pickFromBtn");
  const pickToBtn = document.getElementById("pickToBtn");
  const pickBanner = document.getElementById("pickBanner");
  const pickBannerText = document.getElementById("pickBannerText");
  const cancelPickBtn = document.getElementById("cancelPickBtn");
  const routeResult = document.getElementById("routeResult");
  const routeDistance = document.getElementById("routeDistance");
  const routeTime = document.getElementById("routeTime");
  const routeSubtitle = document.getElementById("routeSubtitle");
  const routeNote = document.getElementById("routeNote");
  const stepsList = document.getElementById("stepsList");
  const shareBtn = document.getElementById("shareBtn");
  const quickRoutesEl = document.getElementById("quickRoutes");
  const dirSearch = document.getElementById("dirSearch");
  const categoryChips = document.getElementById("categoryChips");
  const floatingChips = document.getElementById("floatingChips");
  const placeList = document.getElementById("placeList");
  const detailCard = document.getElementById("detailCard");
  const detailBadge = document.getElementById("detailBadge");
  const detailName = document.getElementById("detailName");
  const detailShort = document.getElementById("detailShort");
  const detailDesc = document.getElementById("detailDesc");
  const detailTags = document.getElementById("detailTags");
  const detailFromBtn = document.getElementById("detailFromBtn");
  const detailToBtn = document.getElementById("detailToBtn");
  const closeDetailBtn = document.getElementById("closeDetailBtn");
  const scaleLine = document.getElementById("scaleLine");
  const scaleLabel = document.getElementById("scaleLabel");
  const legendPopover = document.getElementById("legendPopover");
  const legendGrid = document.getElementById("legendGrid");
  const toastEl = document.getElementById("toast");

  // State
  const state = {
    fromId: null,
    toId: null,
    selectedPlaceId: null,
    activeCategory: "all",
    routeMode: "fastest", // fastest | accessible | shaded
    pickTarget: null, // null | "from" | "to"
    currentRoute: null,
    dark: false,
    // Camera transform (applied inside SVG coordinate space 1200x840)
    cam: { x: 0, y: 0, scale: 1 },
    minScale: 0.72,
    maxScale: 4.2,
  };

  // Build lookups & graph
  const placeById = Object.fromEntries(DATA.places.map((p) => [p.id, p]));
  const adj = {};
  Object.keys(DATA.nodes).forEach((id) => (adj[id] = []));

  DATA.edges.forEach(([a, b, opts = {}]) => {
    const na = DATA.nodes[a];
    const nb = DATA.nodes[b];
    if (!na || !nb) return;
    const distPx = Math.hypot(nb.x - na.x, nb.y - na.y);
    const distM = distPx / DATA.meta.pxPerMeter;
    const edgeInfo = {
      distM,
      accessible: opts.accessible !== false,
      shaded: Boolean(opts.shaded),
      road: Boolean(opts.road),
      kind: opts.kind || (opts.road ? "road" : "walk"),
    };
    adj[a].push({ to: b, ...edgeInfo });
    adj[b].push({ to: a, ...edgeInfo });
  });

  function el(tag, attrs = {}, parent = null) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v !== undefined && v !== null) node.setAttribute(k, String(v));
    }
    if (parent) parent.appendChild(node);
    return node;
  }

  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add("hidden"), 2500);
  }

  // Render static map layers
  function renderMap() {
    Object.values(layers).forEach((l) => (l.innerHTML = ""));

    // Base ground & campus perimeter
    el("rect", { x: -400, y: -300, width: 2000, height: 1500, fill: "var(--map-bg)" }, layers.base);
    el("polygon", {
      points: DATA.boundary,
      fill: "var(--campus-ground)",
      stroke: "var(--campus-border)",
      "stroke-width": 4,
      "stroke-linejoin": "round",
    }, layers.base);

    // Subtle architectural grid lines
    const gridG = el("g", { opacity: 0.2 }, layers.base);
    for (let x = 120; x <= 1080; x += 120) {
      el("line", { x1: x, y1: 0, x2: x, y2: VB_H, stroke: "var(--campus-border)", "stroke-width": 0.7, "stroke-dasharray": "4 6" }, gridG);
    }
    for (let y = 120; y <= 840; y += 120) {
      el("line", { x1: 0, y1: y, x2: VB_W, y2: y, stroke: "var(--campus-border)", "stroke-width": 0.7, "stroke-dasharray": "4 6" }, gridG);
    }

    // Real-world surrounding geographic context (optional polygons + railway corridor + road labels)
    if (DATA.context) {
      const ctx = DATA.context;
      if (ctx.vsezPolygon) {
        el("polygon", { points: ctx.vsezPolygon, fill: "url(#vsezPattern)", stroke: "var(--campus-border)", "stroke-width": 1.2, opacity: 0.9 }, layers.context);
      }
      (ctx.vsezLabels || []).forEach((lb) => {
        const t = el("text", {
          x: lb.x, y: lb.y, class: "context-label",
          transform: lb.rot ? `rotate(${lb.rot} ${lb.x} ${lb.y})` : undefined,
        }, layers.context);
        t.textContent = lb.text;
      });
      if (ctx.saiNagarPolygon) {
        el("polygon", { points: ctx.saiNagarPolygon, fill: "var(--plaza)", stroke: "var(--plaza-stroke)", "stroke-width": 1, "stroke-dasharray": "4 4", opacity: 0.85 }, layers.context);
      }
      if (ctx.saiNagarLabel) {
        const t = el("text", { x: ctx.saiNagarLabel.x, y: ctx.saiNagarLabel.y, class: "context-label" }, layers.context);
        t.textContent = ctx.saiNagarLabel.text;
      }
      if (ctx.stream) {
        const sd = ctx.stream.map((p, i) => `${i === 0 ? "M" : "L"}${p[0]},${p[1]}`).join(" ");
        el("path", { d: sd, fill: "none", stroke: "var(--stream-fill)", "stroke-width": 10, "stroke-linecap": "round", opacity: 0.45 }, layers.context);
        el("path", { d: sd, fill: "none", stroke: "var(--stream-fill)", "stroke-width": 4, "stroke-linecap": "round", opacity: 0.8 }, layers.context);
      }
      if (ctx.railLine) {
        const rd = ctx.railLine.map((p, i) => `${i === 0 ? "M" : "L"}${p[0]},${p[1]}`).join(" ");
        el("path", { d: rd, fill: "none", stroke: "var(--rail-bed)", "stroke-width": 20 }, layers.context);
        el("path", { d: rd, fill: "none", stroke: "var(--rail-line)", "stroke-width": 2.4, "stroke-dasharray": "2 9" }, layers.context);
        const [p0, p1] = ctx.railLine;
        const ang = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
        const nx = -Math.sin(ang), ny = Math.cos(ang);
        [-5, 5].forEach((off) => {
          el("line", {
            x1: p0[0] + nx * off, y1: p0[1] + ny * off,
            x2: p1[0] + nx * off, y2: p1[1] + ny * off,
            stroke: "var(--rail-line)", "stroke-width": 1.6,
          }, layers.context);
        });
        if (ctx.railLabel) {
          const t = el("text", {
            x: ctx.railLabel.x, y: ctx.railLabel.y, class: "context-label",
            transform: `rotate(${ctx.railLabel.rot} ${ctx.railLabel.x} ${ctx.railLabel.y})`,
          }, layers.context);
          t.textContent = ctx.railLabel.text;
        }
      }
      (ctx.extraLabels || []).forEach((lb) => {
        const t = el("text", {
          x: lb.x, y: lb.y, class: "context-label",
          transform: lb.rot ? `rotate(${lb.rot} ${lb.x} ${lb.y})` : undefined,
        }, layers.context);
        t.textContent = lb.text;
      });
    }

    // Landscapes
    DATA.landscapes.forEach((item) => {
      if (item.type === "ellipse") {
        el("ellipse", { cx: item.cx, cy: item.cy, rx: item.rx, ry: item.ry, fill: item.fill, stroke: item.stroke, "stroke-width": item.sw || 1, transform: item.transform }, layers.landscapes);
      } else if (item.type === "rect") {
        el("rect", { x: item.x, y: item.y, width: item.w, height: item.h, rx: item.rx || 0, fill: item.fill, stroke: item.stroke, "stroke-width": item.sw || 1, transform: item.transform }, layers.landscapes);
      } else if (item.type === "polygon") {
        el("polygon", { points: item.points, fill: item.fill, stroke: item.stroke, "stroke-width": item.sw || 1 }, layers.landscapes);
      }
    });

    // Roads
    DATA.roads.forEach((rd) => {
      const d = rd.points.map((p, i) => `${i === 0 ? "M" : "L"}${p[0]},${p[1]}`).join(" ");
      el("path", { d, fill: "none", stroke: "var(--road-edge)", "stroke-width": rd.width + 3, "stroke-linecap": "round", "stroke-linejoin": "round" }, layers.roads);
      el("path", { d, fill: "none", stroke: "var(--road)", "stroke-width": rd.width, "stroke-linecap": "round", "stroke-linejoin": "round" }, layers.roads);
      if (rd.main) {
        el("path", { d, fill: "none", stroke: "var(--road-dash)", "stroke-width": 2.2, "stroke-dasharray": "16 14", opacity: 0.85 }, layers.roads);
      }
      if (rd.label) {
        const rot = rd.labelRot !== undefined ? rd.labelRot : (rd.vertical ? -90 : 0);
        const txt = el("text", {
          x: rd.labelPos[0],
          y: rd.labelPos[1],
          class: "road-label",
          transform: rot ? `rotate(${rot} ${rd.labelPos[0]} ${rd.labelPos[1]})` : undefined,
        }, layers.roads);
        txt.textContent = rd.label;
      }
    });

    // Walkways (derived directly from graph edges so visuals match routing!)
    DATA.edges.forEach(([a, b, opts = {}]) => {
      const na = DATA.nodes[a];
      const nb = DATA.nodes[b];
      if (!na || !nb) return;
      if (opts.road) return; // drawn as road
      const isShortcut = opts.accessible === false;
      el("line", {
        x1: na.x, y1: na.y, x2: nb.x, y2: nb.y,
        stroke: isShortcut ? "var(--campus-border)" : "var(--walkway-edge)",
        "stroke-width": isShortcut ? 3.5 : 6.5,
        "stroke-linecap": "round",
        "stroke-dasharray": isShortcut ? "4 4" : undefined,
      }, layers.walkways);
      if (!isShortcut) {
        el("line", {
          x1: na.x, y1: na.y, x2: nb.x, y2: nb.y,
          stroke: "var(--walkway)",
          "stroke-width": 4.2,
          "stroke-linecap": "round",
        }, layers.walkways);
      }
    });

    // Buildings & Zones
    DATA.places.forEach((p) => {
      const cat = DATA.categories[p.category];
      const fill = state.dark ? cat.darkFill : cat.fill;
      const stroke = state.dark ? cat.darkStroke : cat.stroke;
      const g = el("g", { class: "bldg-group", "data-place-id": p.id, tabindex: "0", role: "button", "aria-label": p.name }, layers.buildings);

      if (p.shape.type === "rect") {
        const s = p.shape;
        const rectFill = s.courtColor ? s.courtColor : s.pattern ? `url(#${s.pattern})` : fill;
        el("rect", {
          x: s.x, y: s.y, width: s.w, height: s.h, rx: s.rx || 6,
          fill: rectFill, stroke, "stroke-width": 2,
          class: "bldg-shape",
          transform: s.transform,
          filter: p.category === "sports" || p.category === "parking" ? undefined : "url(#bldgShadow)",
        }, g);
        if (p.id === "basketball_court") {
          el("rect", { x: s.x + 5, y: s.y + 5, width: s.w - 10, height: s.h - 10, fill: "none", stroke: "rgba(255,255,255,0.8)", "stroke-width": 1.2, transform: s.transform }, g);
          el("line", { x1: s.x + 5, y1: s.y + s.h / 2, x2: s.x + s.w - 5, y2: s.y + s.h / 2, stroke: "rgba(255,255,255,0.8)", "stroke-width": 1.1, transform: s.transform }, g);
        }
      } else if (p.shape.type === "ellipse") {
        const s = p.shape;
        const eFill = s.pattern ? `url(#${s.pattern})` : fill;
        el("ellipse", {
          cx: s.cx, cy: s.cy, rx: s.rx, ry: s.ry,
          fill: eFill, stroke, "stroke-width": 2,
          class: "bldg-shape",
          transform: s.transform,
          filter: p.category === "sports" ? undefined : "url(#bldgShadow)",
        }, g);
      } else if (p.shape.type === "polygon") {
        el("polygon", {
          points: p.shape.points,
          fill, stroke, "stroke-width": 2.2,
          "stroke-linejoin": "round",
          class: "bldg-shape",
          filter: "url(#bldgShadow)",
        }, g);
      }

      // Extra detail shapes (courtyards, rooftop solar panels, pitches, school wings)
      if (p.extraShapes) {
        p.extraShapes.forEach((es) => {
          const ef = es.pattern ? `url(#${es.pattern})` : (es.fill !== undefined ? es.fill : fill);
          const estroke = es.stroke !== undefined ? es.stroke : stroke;
          if (es.type === "ellipse") {
            el("ellipse", { cx: es.cx, cy: es.cy, rx: es.rx, ry: es.ry, fill: ef, stroke: estroke, "stroke-width": es.sw || 1.2, transform: es.transform }, g);
          } else if (es.type === "polygon") {
            el("polygon", { points: es.points, fill: ef, stroke: estroke, "stroke-width": es.sw || 1.2 }, g);
          } else {
            el("rect", { x: es.x, y: es.y, width: es.w, height: es.h, rx: es.rx || 2, fill: ef, stroke: estroke, "stroke-width": es.sw || 1.4, transform: es.transform }, g);
          }
        });
      }

      // Wing labels for X-shaped Main Block
      if (p.wingLabels) {
        p.wingLabels.forEach((wl) => {
          const t = el("text", { x: wl.x, y: wl.y, "font-size": 8.5, "font-weight": 700, fill: stroke, "text-anchor": "middle", "pointer-events": "none" }, g);
          t.textContent = wl.text;
        });
      }

      // Click & keyboard handler
      g.addEventListener("click", (evt) => {
        evt.stopPropagation();
        handlePlaceClick(p.id);
      });
      g.addEventListener("keydown", (evt) => {
        if (evt.key === "Enter" || evt.key === " ") {
          evt.preventDefault();
          handlePlaceClick(p.id);
        }
      });

      // Labels
      const l = el("text", { x: p.labelPos[0], y: p.labelPos[1] - 2, class: "map-label" }, layers.labels);
      l.textContent = p.shortLabel;
      if (p.subLabel) {
        const s = el("text", { x: p.labelPos[0], y: p.labelPos[1] + 10, class: "map-label-sub" }, layers.labels);
        s.textContent = p.subLabel;
      }
    });

    // Trees (drawn after lawns/roads, subtle canopies)
    DATA.trees.forEach(([tx, ty, tr]) => {
      el("circle", { cx: tx + 1.5, cy: ty + 2, r: tr, fill: "rgba(48,46,41,0.14)" }, layers.details);
      el("circle", { cx: tx, cy: ty, r: tr, fill: "var(--tree-fill)", stroke: "var(--tree-dark)", "stroke-width": 0.9 }, layers.details);
    });

    // Apply visual filters & route if active
    applyCategoryHighlight();
    if (state.currentRoute) drawRoute(state.currentRoute);
    applySelectedHighlight();
  }

  function applyCategoryHighlight() {
    document.querySelectorAll(".bldg-group").forEach((g) => {
      const id = g.getAttribute("data-place-id");
      const p = placeById[id];
      const match = state.activeCategory === "all" || p.category === state.activeCategory;
      g.classList.toggle("dimmed", !match);
    });
  }

  function applySelectedHighlight() {
    document.querySelectorAll(".bldg-group").forEach((g) => {
      const id = g.getAttribute("data-place-id");
      g.classList.toggle("selected", id === state.selectedPlaceId);
    });
  }

  // Handle clicking a place on map
  function handlePlaceClick(placeId) {
    if (state.pickTarget) {
      if (state.pickTarget === "from") setFrom(placeId);
      else setTo(placeId);
      setPickMode(null);
      if (state.fromId && state.toId) computeAndDisplayRoute();
      return;
    }
    selectPlace(placeId, false);
  }

  function selectPlace(placeId, panTo = true) {
    const p = placeById[placeId];
    if (!p) return;
    state.selectedPlaceId = placeId;
    applySelectedHighlight();

    const cat = DATA.categories[p.category];
    detailBadge.textContent = cat.label;
    detailBadge.style.background = cat.badge;
    detailName.textContent = p.name;
    detailShort.textContent = p.subLabel || "";
    detailDesc.textContent = p.description;
    detailTags.innerHTML = "";
    (p.tags || []).forEach((tag) => {
      const span = document.createElement("span");
      span.className = "detail-tag";
      span.textContent = tag;
      detailTags.appendChild(span);
    });
    detailCard.classList.remove("hidden");

    if (panTo) {
      focusOnPoint(p.labelPos[0], p.labelPos[1], Math.max(state.cam.scale, 1.55));
    }
  }

  // Camera transform & zoom/pan
  function applyCamera() {
    viewportEl.setAttribute("transform", `translate(${state.cam.x} ${state.cam.y}) scale(${state.cam.scale})`);
    updateScaleBar();
  }

  function updateScaleBar() {
    const svgRect = svg.getBoundingClientRect();
    const viewScaleX = svgRect.width / VB_W;
    const screenPxPerMeter = DATA.meta.pxPerMeter * state.cam.scale * viewScaleX;
    const choices = [10, 20, 25, 50, 75, 100, 150, 200];
    let best = 100;
    for (const c of choices) {
      const px = c * screenPxPerMeter;
      if (px >= 50 && px <= 125) {
        best = c;
        break;
      }
    }
    scaleLine.style.width = `${Math.max(36, Math.min(130, best * screenPxPerMeter))}px`;
    scaleLabel.textContent = `${best} m`;
  }

  function resetView() {
    state.cam = { x: 0, y: 0, scale: 1 };
    applyCamera();
  }

  function zoomAt(factor, clientX, clientY) {
    const rect = svg.getBoundingClientRect();
    const sx = ((clientX - rect.left) / rect.width) * VB_W;
    const sy = ((clientY - rect.top) / rect.height) * VB_H;
    const oldScale = state.cam.scale;
    const newScale = Math.min(state.maxScale, Math.max(state.minScale, oldScale * factor));
    const ratio = newScale / oldScale;
    state.cam.x = sx - (sx - state.cam.x) * ratio;
    state.cam.y = sy - (sy - state.cam.y) * ratio;
    state.cam.scale = newScale;
    applyCamera();
  }

  function focusOnPoint(x, y, targetScale = 1.6) {
    state.cam.scale = Math.min(state.maxScale, Math.max(state.minScale, targetScale));
    state.cam.x = VB_W / 2 - x * state.cam.scale;
    state.cam.y = VB_H / 2 - y * state.cam.scale;
    applyCamera();
  }

  function fitBox(minX, minY, maxX, maxY, pad = 90) {
    const w = Math.max(120, maxX - minX + pad * 2);
    const h = Math.max(120, maxY - minY + pad * 2);
    const s = Math.min(state.maxScale, Math.max(state.minScale, Math.min(VB_W / w, VB_H / h)));
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    state.cam.scale = s;
    state.cam.x = VB_W / 2 - cx * s;
    state.cam.y = VB_H / 2 - cy * s;
    applyCamera();
  }

  // Panning + wheel + pinch
  let isDragging = false;
  let dragStart = { x: 0, y: 0, camX: 0, camY: 0 };
  const pointers = new Map();
  let lastPinchDist = null;

  svg.addEventListener("pointerdown", (e) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      isDragging = true;
      dragStart = { x: e.clientX, y: e.clientY, camX: state.cam.x, camY: state.cam.y };
      svg.classList.add("dragging");
    } else if (pointers.size === 2) {
      isDragging = false;
      const pts = [...pointers.values()];
      lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    }
  });

  window.addEventListener("pointermove", (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.size === 2) {
      const pts = [...pointers.values()];
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      if (lastPinchDist && dist > 10) {
        zoomAt(dist / lastPinchDist, midX, midY);
      }
      lastPinchDist = dist;
      return;
    }

    if (!isDragging) return;
    const rect = svg.getBoundingClientRect();
    const dx = ((e.clientX - dragStart.x) / rect.width) * VB_W;
    const dy = ((e.clientY - dragStart.y) / rect.height) * VB_H;
    state.cam.x = dragStart.camX + dx;
    state.cam.y = dragStart.camY + dy;
    applyCamera();
  });

  function endPointer(e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) lastPinchDist = null;
    if (pointers.size === 0) {
      isDragging = false;
      svg.classList.remove("dragging");
    }
  }
  window.addEventListener("pointerup", endPointer);
  window.addEventListener("pointercancel", endPointer);

  svg.addEventListener("wheel", (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.16 : 0.86;
    zoomAt(factor, e.clientX, e.clientY);
  }, { passive: false });

  svg.addEventListener("click", () => {
    if (!state.pickTarget) {
      state.selectedPlaceId = null;
      applySelectedHighlight();
      detailCard.classList.add("hidden");
    }
  });

  // Dijkstra Pathfinding across candidate entry nodes
  function runDijkstra(startNodes, endNodes, mode) {
    const endSet = new Set(endNodes);
    const dist = {};
    const cost = {};
    const prev = {};
    const visited = new Set();
    const pq = [];

    startNodes.forEach((n) => {
      dist[n] = 0;
      cost[n] = 0;
      pq.push({ node: n, c: 0 });
    });

    while (pq.length) {
      pq.sort((a, b) => a.c - b.c);
      const { node } = pq.shift();
      if (visited.has(node)) continue;
      visited.add(node);

      if (endSet.has(node)) {
        const path = [];
        let cur = node;
        while (cur) {
          path.unshift(cur);
          cur = prev[cur];
        }
        return { path, totalDistM: dist[node] };
      }

      for (const edge of adj[node] || []) {
        if (mode === "accessible" && !edge.accessible) continue;
        let weight = edge.distM;
        if (mode === "shaded") {
          weight *= edge.shaded ? 0.8 : edge.road ? 0.92 : 1.35;
        }
        const nc = cost[node] + weight;
        if (nc < (cost[edge.to] ?? Infinity)) {
          cost[edge.to] = nc;
          dist[edge.to] = dist[node] + edge.distM;
          prev[edge.to] = node;
          pq.push({ node: edge.to, c: nc });
        }
      }
    }
    return null;
  }

  function bearingDeg(a, b) {
    return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  }

  function turnInstruction(angleDelta) {
    // SVG y increases downward, so positive delta = clockwise = turn RIGHT
    if (angleDelta > 35 && angleDelta <= 125) return { verb: "Turn right", icon: "↱" };
    if (angleDelta > 15 && angleDelta <= 35) return { verb: "Bear right", icon: "↗" };
    if (angleDelta < -35 && angleDelta >= -125) return { verb: "Turn left", icon: "↰" };
    if (angleDelta < -15 && angleDelta >= -35) return { verb: "Bear left", icon: "↖" };
    if (Math.abs(angleDelta) > 125) return { verb: "Make a U-turn", icon: "↺" };
    return { verb: "Continue straight", icon: "↑" };
  }

  function buildSteps(path, fromPlace, toPlace) {
    const steps = [];
    if (path.length === 1) {
      steps.push({ icon: "📍", text: `You are already at ${toPlace.name}.`, distM: 0, node: path[0] });
      return steps;
    }

    steps.push({
      icon: "🟢",
      text: `Start at <strong>${fromPlace.name}</strong>`,
      distM: 0,
      node: path[0],
    });

    for (let i = 0; i < path.length - 1; i++) {
      const a = DATA.nodes[path[i]];
      const b = DATA.nodes[path[i + 1]];
      const segDist = Math.hypot(b.x - a.x, b.y - a.y) / DATA.meta.pxPerMeter;
      let icon = "↑";
      let verb = "Head toward";

      if (i > 0) {
        const prev = DATA.nodes[path[i - 1]];
        let delta = bearingDeg(a, b) - bearingDeg(prev, a);
        while (delta > 180) delta -= 360;
        while (delta < -180) delta += 360;
        const turn = turnInstruction(delta);
        icon = turn.icon;
        verb = `${turn.verb} toward`;
      }

      const targetLabel = b.label || "next junction";
      steps.push({
        icon,
        text: `${verb} <strong>${targetLabel}</strong>`,
        distM: segDist,
        node: path[i + 1],
      });
    }

    steps.push({
      icon: "🏁",
      text: `Arrive at <strong>${toPlace.name}</strong>`,
      distM: 0,
      node: path[path.length - 1],
    });
    return steps;
  }

  function drawRoute(route) {
    layers.route.innerHTML = "";
    layers.markers.innerHTML = "";
    if (!route || !route.path.length) return;

    const pts = route.path.map((id) => DATA.nodes[id]);
    const d = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`).join(" ");

    if (pts.length > 1) {
      el("path", { d, class: "route-line-bg" }, layers.route);
      el("path", { d, class: "route-line-main" }, layers.route);
      el("path", { d, class: "route-line-dash" }, layers.route);
    }

    // Start marker (dark sage green)
    const start = pts[0];
    const sg = el("g", { filter: "url(#pinShadow)", class: "marker-start-group" }, layers.markers);
    el("circle", { cx: start.x, cy: start.y, r: 12, fill: "#657B55", opacity: 0.2, class: "marker-halo" }, sg);
    el("circle", { cx: start.x, cy: start.y, r: 7.5, fill: "#657B55", stroke: "#FFFFFF", "stroke-width": 2.4 }, sg);

    // End pin (terracotta teardrop)
    const end = pts[pts.length - 1];
    const eg = el("g", { transform: `translate(${end.x} ${end.y})`, filter: "url(#pinShadow)", class: "marker-dest-group" }, layers.markers);
    el("circle", { cx: 0, cy: 0, r: 11, fill: "#C97957", opacity: 0.22, class: "marker-halo" }, eg);
    el("path", { d: "M0,0 C-7,-9 -11,-15 -11,-21 A11,11 0 1,1 11,-21 C11,-15 7,-9 0,0 Z", fill: "#C97957", stroke: "#FFFFFF", "stroke-width": 2 }, eg);
    el("circle", { cx: 0, cy: -21, r: 4, fill: "#FFFFFF" }, eg);
  }

  function computeAndDisplayRoute() {
    if (!state.fromId || !state.toId) {
      showToast("Select both a starting point and a destination.");
      return;
    }
    const fromPlace = placeById[state.fromId];
    const toPlace = placeById[state.toId];
    const startNodes = [fromPlace.entryNode, ...(fromPlace.altNodes || [])];
    const endNodes = [toPlace.entryNode, ...(toPlace.altNodes || [])];

    const res = runDijkstra(startNodes, endNodes, state.routeMode);
    if (!res) {
      showToast("No route found with current filter. Try Shortest Walk.");
      return;
    }

    state.currentRoute = res;
    drawRoute(res);

    const meters = Math.round(res.totalDistM);
    const mins = Math.max(1, Math.round(res.totalDistM / DATA.meta.walkSpeedMps / 60));
    routeDistance.textContent = `${meters} m`;
    routeTime.textContent = meters === 0 ? "0 min" : `~${mins} min`;
    const modeLabel = state.routeMode === "accessible" ? "Step-free route" : state.routeMode === "shaded" ? "Shaded / main avenue" : "Shortest walking path";
    routeSubtitle.textContent = modeLabel;

    // Check if route uses shortcut
    const usedShortcut = res.path.some((id, idx) => {
      if (idx === res.path.length - 1) return false;
      const e = (adj[id] || []).find((x) => x.to === res.path[idx + 1]);
      return e && !e.accessible;
    });
    if (usedShortcut) {
      routeNote.textContent = "Includes an unpaved path behind Steel City Public School. Switch to Step-Free for paved roads.";
      routeNote.classList.remove("hidden");
    } else {
      routeNote.classList.add("hidden");
    }

    // Build turn-by-turn list
    const steps = buildSteps(res.path, fromPlace, toPlace);
    stepsList.innerHTML = "";
    steps.forEach((s) => {
      const li = document.createElement("li");
      li.className = "step-item";
      li.innerHTML = `
        <span class="step-icon">${s.icon}</span>
        <span class="step-text">${s.text}</span>
        <span class="step-dist">${s.distM > 1 ? `${Math.round(s.distM)} m` : ""}</span>
      `;
      li.addEventListener("click", () => {
        const n = DATA.nodes[s.node];
        if (n) focusOnPoint(n.x, n.y, Math.max(state.cam.scale, 1.8));
      });
      stepsList.appendChild(li);
    });

    routeResult.classList.remove("hidden");

    // Frame route nicely
    const xs = res.path.map((id) => DATA.nodes[id].x);
    const ys = res.path.map((id) => DATA.nodes[id].y);
    fitBox(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), 110);

    // Update URL query params quietly for sharing
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("from", state.fromId);
      url.searchParams.set("to", state.toId);
      url.searchParams.set("mode", state.routeMode);
      window.history.replaceState({}, "", url.toString());
    } catch (_) {}
  }

  function clearRoute() {
    state.fromId = null;
    state.toId = null;
    state.currentRoute = null;
    fromInput.value = "";
    toInput.value = "";
    layers.route.innerHTML = "";
    layers.markers.innerHTML = "";
    routeResult.classList.add("hidden");
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("from");
      url.searchParams.delete("to");
      url.searchParams.delete("mode");
      window.history.replaceState({}, "", url.toString());
    } catch (_) {}
    resetView();
  }

  function setFrom(id) {
    state.fromId = id;
    fromInput.value = placeById[id]?.name || "";
  }

  function setTo(id) {
    state.toId = id;
    toInput.value = placeById[id]?.name || "";
  }

  function setPickMode(target) {
    state.pickTarget = target;
    pickFromBtn.classList.toggle("active", target === "from");
    pickToBtn.classList.toggle("active", target === "to");
    svg.classList.toggle("picking", Boolean(target));
    if (target) {
      pickBannerText.textContent = target === "from" ? "Click a building on the map for Start Point" : "Click a building on the map for Destination";
      pickBanner.classList.remove("hidden");
    } else {
      pickBanner.classList.add("hidden");
    }
  }

  // Search / Autocomplete
  function matchPlaces(query) {
    const q = query.trim().toLowerCase();
    if (!q) return DATA.places;
    return DATA.places.filter((p) => {
      if (p.name.toLowerCase().includes(q)) return true;
      if (p.shortLabel.toLowerCase().includes(q)) return true;
      if ((p.subLabel || "").toLowerCase().includes(q)) return true;
      if ((p.aliases || []).some((a) => a.toLowerCase().includes(q))) return true;
      if ((p.tags || []).some((t) => t.toLowerCase().includes(q))) return true;
      return false;
    });
  }

  function setupCombo(input, dropdown, onSelect) {
    const isDest = input === toInput;
    function getSectionHits(q) {
      if (!isDest || !q.trim() || typeof window.matchCampusSection !== "function") return [];
      const hasNum = /\d|\b(a|b|c|d|e)\b/i.test(q);
      const list = window.matchCampusSection(q);
      return (hasNum ? list : list.filter(s => s.section_label.toLowerCase().includes(q.toLowerCase()))).slice(0, 4);
    }
    function getFuzzyCatalogHits(q) {
      if (!isDest || !q.trim() || typeof window.fuzzyFindCampusLocations !== "function") return [];
      return window.fuzzyFindCampusLocations(q, { limit: 7 });
    }
    function selectSection(sec) {
      if (!state.fromId) setFrom("auto_stand");
      const placeId = sec.map2d_place_id && placeById[sec.map2d_place_id] ? sec.map2d_place_id : "main_block";
      setTo(placeId);
      toInput.value = `${sec.section_label} → Room ${sec.room_code} (${sec.building_name})`;
      dropdown.classList.remove("open");
      if (state.fromId) computeAndDisplayRoute();
      if (typeof showToast === "function") {
        showToast(`${sec.section_label} → Room ${sec.room_code} · ${sec.building_name}, ${sec.floor_label}`);
      }
      try {
        window.dispatchEvent(new CustomEvent("viit-section-selected", { detail: sec }));
      } catch (_) {}
    }
    function selectCatalogHit(hit) {
      if (!state.fromId) setFrom("auto_stand");
      // Map specific Main Block room pins if available, otherwise route to the exact building
      let placeId = hit.block && placeById[hit.block] ? hit.block : "main_block";
      if (hit.code === "A-12" && placeById["mb_staff_room"]) placeId = "mb_staff_room";
      else if (hit.code === "C-02" && placeById["mb_mens_washroom"]) placeId = "mb_mens_washroom";
      else if (hit.code === "C-03" && placeById["mb_womens_washroom"]) placeId = "mb_womens_washroom";
      else if (hit.code === "C-12" && placeById["mb_admin_room"]) placeId = "mb_admin_room";
      else if (hit.code === "D-22" && placeById["mb_dwing_library"]) placeId = "mb_dwing_library";
      setTo(placeId);
      toInput.value = hit.kind === "room"
        ? `${hit.code} — ${hit.name} (${hit.building_short})`
        : `${hit.name}`;
      dropdown.classList.remove("open");
      if (state.fromId) computeAndDisplayRoute();
      if (typeof showToast === "function") {
        const prefix = hit.exact ? "" : "Nearest match: ";
        showToast(hit.kind === "room"
          ? `${prefix}${hit.code} — ${hit.name} · ${hit.building_short}, ${hit.floor_label}${hit.wing ? " (" + hit.wing + " Wing)" : ""}`
          : `${prefix}${hit.name}`);
      }
    }
    function openList() {
      const q = input.value.trim();
      const secHits = getSectionHits(q);
      const list = matchPlaces(q);
      const catHits = getFuzzyCatalogHits(q);
      const shownPlaceIds = new Set();
      dropdown.innerHTML = "";
      if (!secHits.length && !list.length && !catHits.length) {
        dropdown.innerHTML = `<div class="dd-item"><span style="color:var(--muted)">No matching location</span></div>`;
      } else {
        secHits.forEach((sec) => {
          const item = document.createElement("div");
          item.className = "dd-item";
          item.setAttribute("role", "option");
          item.innerHTML = `<span><strong>${sec.section_label}</strong> → Room <strong style="color:#C97957">${sec.room_code}</strong></span><small>${sec.building_name} · ${sec.floor_label}</small>`;
          item.addEventListener("mousedown", (e) => {
            e.preventDefault();
            selectSection(sec);
          });
          dropdown.appendChild(item);
        });
        // Show exact & fuzzy room hits (like DB-303, DA-303) right near the top!
        catHits.filter(h => h.kind === "room").slice(0, 6).forEach((h) => {
          const item = document.createElement("div");
          item.className = "dd-item";
          item.setAttribute("role", "option");
          const tag = h.exact ? "" : ` <em style="color:#788B62;font-size:10px;font-style:normal;font-weight:700">(Nearest)</em>`;
          item.innerHTML = `<span><strong style="color:#C97957">${h.code}</strong> — ${h.name}${tag}</span><small>${h.building_short} · ${h.floor_label}</small>`;
          item.addEventListener("mousedown", (e) => {
            e.preventDefault();
            selectCatalogHit(h);
          });
          dropdown.appendChild(item);
        });
        list.slice(0, 8).forEach((p) => {
          shownPlaceIds.add(p.id);
          const item = document.createElement("div");
          item.className = "dd-item";
          item.setAttribute("role", "option");
          item.innerHTML = `<span>${p.name}</span><small>${DATA.categories[p.category].label}</small>`;
          item.addEventListener("mousedown", (e) => {
            e.preventDefault();
            onSelect(p.id);
            dropdown.classList.remove("open");
          });
          dropdown.appendChild(item);
        });
        // If no direct place matched, also show fuzzy block matches ("dharitri", "sagra", "cantean")
        if (!list.length) {
          catHits.filter(h => h.kind === "block" && !shownPlaceIds.has(h.block)).slice(0, 4).forEach((h) => {
            const item = document.createElement("div");
            item.className = "dd-item";
            item.setAttribute("role", "option");
            item.innerHTML = `<span>${h.name} <em style="color:#788B62;font-size:10px;font-style:normal;font-weight:700">(Nearest)</em></span><small>${h.dept}</small>`;
            item.addEventListener("mousedown", (e) => {
              e.preventDefault();
              selectCatalogHit(h);
            });
            dropdown.appendChild(item);
          });
        }
      }
      dropdown.classList.add("open");
    }
    input.addEventListener("focus", openList);
    input.addEventListener("input", openList);
    input.addEventListener("blur", () => setTimeout(() => dropdown.classList.remove("open"), 150));
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        const q = input.value.trim();
        const secHits = getSectionHits(q);
        if (secHits.length) { selectSection(secHits[0]); return; }
        const catHits = getFuzzyCatalogHits(q);
        if (catHits.length && catHits[0].kind === "room" && catHits[0].score >= 100) { selectCatalogHit(catHits[0]); return; }
        const list = matchPlaces(q);
        if (list.length) {
          onSelect(list[0].id);
          dropdown.classList.remove("open");
          if (state.fromId && state.toId) computeAndDisplayRoute();
          return;
        }
        if (catHits.length) selectCatalogHit(catHits[0]);
      }
    });
  }

  setupCombo(fromInput, fromDropdown, (id) => {
    setFrom(id);
    if (state.toId) computeAndDisplayRoute();
  });
  setupCombo(toInput, toDropdown, (id) => {
    setTo(id);
    if (state.fromId) computeAndDisplayRoute();
  });

  // Render Quick Routes
  DATA.quickRoutes.forEach((qr) => {
    const btn = document.createElement("button");
    btn.className = "quick-chip";
    btn.innerHTML = `<span>${qr.label}</span><span>Go →</span>`;
    btn.addEventListener("click", () => {
      setFrom(qr.from);
      setTo(qr.to);
      computeAndDisplayRoute();
    });
    quickRoutesEl.appendChild(btn);
  });

  // Render Categories & Legend
  function renderCategoryChips(container) {
    container.innerHTML = "";
    const allBtn = document.createElement("button");
    allBtn.className = `cat-chip ${state.activeCategory === "all" ? "active" : ""}`;
    allBtn.textContent = "All";
    allBtn.addEventListener("click", () => setCategory("all"));
    container.appendChild(allBtn);

    Object.entries(DATA.categories).forEach(([key, cat]) => {
      const btn = document.createElement("button");
      btn.className = `cat-chip ${state.activeCategory === key ? "active" : ""}`;
      btn.innerHTML = `<span class="swatch" style="background:${cat.badge}"></span>${cat.label}`;
      btn.addEventListener("click", () => setCategory(key));
      container.appendChild(btn);
    });
  }

  function setCategory(catKey) {
    state.activeCategory = catKey;
    renderCategoryChips(categoryChips);
    renderCategoryChips(floatingChips);
    applyCategoryHighlight();
    renderDirectoryList();
  }

  function renderDirectoryList() {
    const q = dirSearch.value;
    const filtered = matchPlaces(q).filter((p) => state.activeCategory === "all" || p.category === state.activeCategory);
    placeList.innerHTML = "";
    if (!filtered.length) {
      placeList.innerHTML = `<p style="font-size:12.5px;color:var(--muted);text-align:center;margin:20px 0;">No campus locations match your filter.</p>`;
      return;
    }
    filtered.forEach((p) => {
      const cat = DATA.categories[p.category];
      const card = document.createElement("div");
      card.className = "place-card";
      card.innerHTML = `
        <div>
          <h3>${p.name}</h3>
          <p>${p.subLabel || cat.label}</p>
        </div>
        <span class="place-pill" style="background:${cat.badge}">${cat.label.split(" ")[0]}</span>
      `;
      card.addEventListener("click", () => selectPlace(p.id, true));
      placeList.appendChild(card);
    });
  }

  function renderLegend() {
    legendGrid.innerHTML = "";
    Object.values(DATA.categories).forEach((cat) => {
      const row = document.createElement("div");
      row.className = "legend-item";
      row.innerHTML = `<span class="legend-swatch" style="background:${cat.fill};border:1.5px solid ${cat.stroke}"></span><span>${cat.label}</span>`;
      legendGrid.appendChild(row);
    });
    const walkRow = document.createElement("div");
    walkRow.className = "legend-item";
    walkRow.innerHTML = `<span class="legend-swatch" style="background:var(--route-color)"></span><span>Active Navigation Route</span>`;
    legendGrid.appendChild(walkRow);
  }

  // Event bindings
  document.querySelectorAll(".tab").forEach((t) => {
    t.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((x) => {
        x.classList.toggle("active", x === t);
        x.setAttribute("aria-selected", String(x === t));
      });
      const target = t.dataset.tab;
      document.getElementById("panelNavigate").classList.toggle("active", target === "navigate");
      document.getElementById("panelExplore").classList.toggle("active", target === "explore");
    });
  });

  document.querySelectorAll(".mode-pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      document.querySelectorAll(".mode-pill").forEach((x) => x.classList.toggle("active", x === pill));
      state.routeMode = pill.dataset.mode;
      if (state.fromId && state.toId) computeAndDisplayRoute();
    });
  });

  goBtn.addEventListener("click", computeAndDisplayRoute);
  clearRouteBtn.addEventListener("click", clearRoute);
  swapBtn.addEventListener("click", () => {
    const tmp = state.fromId;
    setFrom(state.toId);
    setTo(tmp);
    if (state.fromId && state.toId) computeAndDisplayRoute();
  });
  pickFromBtn.addEventListener("click", () => setPickMode(state.pickTarget === "from" ? null : "from"));
  pickToBtn.addEventListener("click", () => setPickMode(state.pickTarget === "to" ? null : "to"));
  cancelPickBtn.addEventListener("click", () => setPickMode(null));
  dirSearch.addEventListener("input", renderDirectoryList);

  closeDetailBtn.addEventListener("click", () => {
    detailCard.classList.add("hidden");
    state.selectedPlaceId = null;
    applySelectedHighlight();
  });
  detailFromBtn.addEventListener("click", () => {
    if (!state.selectedPlaceId) return;
    setFrom(state.selectedPlaceId);
    switchToNavigateTab();
    detailCard.classList.add("hidden");
    if (state.toId) computeAndDisplayRoute();
    else showToast("Now pick a destination.");
  });
  detailToBtn.addEventListener("click", () => {
    if (!state.selectedPlaceId) return;
    setTo(state.selectedPlaceId);
    if (!state.fromId) setFrom(placeById.auto_stand ? "auto_stand" : DATA.places[0].id);
    switchToNavigateTab();
    detailCard.classList.add("hidden");
    computeAndDisplayRoute();
  });

  function switchToNavigateTab() {
    document.getElementById("tabNavigate").click();
  }

  shareBtn.addEventListener("click", async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      showToast("Shareable route link copied!");
    } catch (_) {
      showToast("Copy URL from address bar to share this route.");
    }
  });

  // Zoom / UI controls
  document.getElementById("zoomInBtn").addEventListener("click", () => {
    const rect = svg.getBoundingClientRect();
    zoomAt(1.28, rect.left + rect.width / 2, rect.top + rect.height / 2);
  });
  document.getElementById("zoomOutBtn").addEventListener("click", () => {
    const rect = svg.getBoundingClientRect();
    zoomAt(0.78, rect.left + rect.width / 2, rect.top + rect.height / 2);
  });
  document.getElementById("resetViewBtn").addEventListener("click", resetView);
  document.getElementById("legendBtn").addEventListener("click", () => legendPopover.classList.toggle("hidden"));
  document.getElementById("printBtn").addEventListener("click", () => window.print());
  document.getElementById("sidebarToggle").addEventListener("click", () => {
    appShell.classList.toggle("sidebar-collapsed");
    setTimeout(updateScaleBar, 260);
  });
  document.getElementById("themeToggle").addEventListener("click", () => {
    state.dark = !state.dark;
    document.body.classList.toggle("dark", state.dark);
    renderMap();
  });

  // Keyboard shortcuts
  window.addEventListener("keydown", (e) => {
    if (["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
      if (e.key === "Escape") document.activeElement.blur();
      return;
    }
    if (e.key === "/") {
      e.preventDefault();
      switchToNavigateTab();
      toInput.focus();
    } else if (e.key === "r" || e.key === "R") {
      resetView();
    } else if (e.key === "+" || e.key === "=") {
      const rect = svg.getBoundingClientRect();
      zoomAt(1.25, rect.left + rect.width / 2, rect.top + rect.height / 2);
    } else if (e.key === "-") {
      const rect = svg.getBoundingClientRect();
      zoomAt(0.8, rect.left + rect.width / 2, rect.top + rect.height / 2);
    } else if (e.key === "Escape") {
      setPickMode(null);
      detailCard.classList.add("hidden");
      legendPopover.classList.add("hidden");
    }
  });

  window.addEventListener("resize", updateScaleBar);

  // Initialize
  renderCategoryChips(categoryChips);
  renderCategoryChips(floatingChips);
  renderDirectoryList();
  renderLegend();
  renderMap();
  updateScaleBar();

  // Check URL params for pre-loaded route, otherwise default to subtle welcome highlight
  try {
    const params = new URLSearchParams(window.location.search);
    const f = params.get("from");
    const t = params.get("to");
    const m = params.get("mode");
    if (m && ["fastest", "accessible", "shaded"].includes(m)) {
      state.routeMode = m;
      document.querySelectorAll(".mode-pill").forEach((x) => x.classList.toggle("active", x.dataset.mode === m));
    }
    if (f && placeById[f]) setFrom(f);
    if (t && placeById[t]) setTo(t);
    if (state.fromId && state.toId) {
      computeAndDisplayRoute();
    }
  } catch (_) {}
})();
