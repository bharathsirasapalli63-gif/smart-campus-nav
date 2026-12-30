// VIIT Duvvada — 2D Campus Navigation Map aligned 1:1 with reference 3D map (viit-3d-map)
// Source coordinate system matches viit-3d-map/index.html:
//   +X = East, -X = West, +Z = South (Main Gate & Railway), -Z = North
//   Scale: 1 world unit = 1 meter -> projected at 2.85 px/m onto SVG viewBox 1200 × 940

(function () {
  const S = 2.85;
  const OX = 600;
  const OY = 468;
  const px = (x) => Math.round((OX + x * S) * 10) / 10;
  const py = (z) => Math.round((OY + z * S) * 10) / 10;
  const rBox = (x1, z1, x2, z2, rx = 4, extra = {}) => ({
    type: "rect",
    x: px(x1),
    y: py(z1),
    w: Math.round((x2 - x1) * S * 10) / 10,
    h: Math.round((z2 - z1) * S * 10) / 10,
    rx,
    ...extra,
  });
  const rotBoxShape = (cx, cz, L, W, angleRad, rx = 4, extra = {}) => ({
    type: "rect",
    x: px(cx - L / 2),
    y: py(cz - W / 2),
    w: Math.round(L * S * 10) / 10,
    h: Math.round(W * S * 10) / 10,
    rx,
    transform: `rotate(${((angleRad * 180) / Math.PI).toFixed(2)} ${px(cx)} ${py(cz)})`,
    ...extra,
  });
  const arcPoly = (cx, cz, rIn, rOut, aStart, aEnd, segs = 18) => {
    const outer = [];
    const inner = [];
    for (let i = 0; i <= segs; i++) {
      const a = aStart + (i / segs) * (aEnd - aStart);
      outer.push(`${px(cx + Math.cos(a) * rOut)},${py(cz + Math.sin(a) * rOut)}`);
      inner.unshift(`${px(cx + Math.cos(a) * rIn)},${py(cz + Math.sin(a) * rIn)}`);
    }
    return [...outer, ...inner].join(" ");
  };
  const poly = (pts) => pts.map(([x, z]) => `${px(x)},${py(z)}`).join(" ");

  // Exact NODES copied from viit-3d-map/index.html
  const rawNodes = {
    // South Main Road + Main Gate
    n_gate:         { x: 42,   z: 118,  label: "Main Gate" },
    n_sp_entry:     { x: 16,   z: 96,   label: "Vignan's Students Parking" },
    n_south_w:      { x: -34,  z: 88,   label: "South Main Ground Curve" },
    n_oval_w_s:     { x: -92,  z: 66,   label: "Darithri South Road" },
    n_mech_labs:    { x: -98,  z: 52,   label: "Mechanical Labs" },
    n_dh_door:      { x: -99,  z: 2,    label: "VIIT Darithri Block (Center Entry)" },
    n_bsh_door:     { x: -116, z: 24,   label: "BS&H Dept" },
    n_oval_w_n:     { x: -96,  z: -42,  label: "Darithri–VIPT Junction" },
    n_nets:         { x: -96,  z: -50,  label: "Vignan Cricket Nets" },
    n_vipt_door:    { x: -84,  z: -86,  label: "VIPT / Pharmacy Block" },
    n_nw_junc:      { x: -78,  z: -118, label: "Girls Hostel Junction" },
    n_park:         { x: -92,  z: -124, label: "Girls Hostel" },

    // Central Straight East-West Avenue (z = -42)
    n_av_w1:        { x: -30,  z: -42,  label: "Play Ground SW Corner" },
    n_canteen_door: { x: -12,  z: -32,  label: "Annaporna Canteen" },
    n_av_mid:       { x: 24,   z: -42,  label: "Main–Sagara Block Avenue" },
    n_av_e1:        { x: 88,   z: -42,  label: "East Avenue Junction" },

    // North Road looping around Play Ground & Sagara Block (+ Back Gate)
    n_pg_s:         { x: -10,  z: -52,  label: "Play Ground Entrance" },
    n_nb_door:      { x: 28,   z: -83,  label: "Sagara Block (SA Entry)" },
    n_n_west:       { x: -30,  z: -118, label: "Play Ground NW" },
    n_n_east:       { x: 88,   z: -118, label: "Sagara Block NE Road" },
    n_e_mid_n:      { x: 88,   z: -84,  label: "Sagara East Road" },
    n_back_gate:    { x: 102,  z: -84,  label: "Back Gate" },

    // Central N-S Spine & Main Block Radial Approaches
    n_mb_sw:        { x: 4,    z: 48,   label: "Main Block SW (A-Wing)" },
    n_mb_nw:        { x: -4,   z: -10,  label: "Main Block NW (B-Wing)" },
    n_mech_door:    { x: 46,   z: -14,  label: "Mechanical Dept (D-Wing)" },
    n_food_bite:    { x: 65,   z: -16,  label: "Food Bite Canteen" },
    n_cse_door:     { x: 56,   z: 50,   label: "CSE / IDEA Lab (E-Wing)" },
    n_mb_se:        { x: 48,   z: 62,   label: "Main Block SE Junction" },
    n_courts:       { x: 44,   z: 76,   label: "Basketball & Sports Courts" },
    n_oval_e:       { x: -24,  z: 18,   label: "Main Ground East" },

    // East Campus Road
    n_bus:          { x: 88,   z: 4,    label: "College Bus Parking" },
    n_east_mid:     { x: 88,   z: 44,   label: "East Campus Road" },
    n_east_s:       { x: 80,   z: 96,   label: "School–Gate Road" },
    n_school:       { x: 108,  z: 44,   label: "Vignan School" },
  };

  const nodes = {};
  for (const [id, n] of Object.entries(rawNodes)) {
    nodes[id] = { x: px(n.x), y: py(n.z), label: n.label };
  }

  // Exact EDGES from viit-3d-map/index.html
  const majorNodeSet = new Set(["n_av_w1", "n_av_mid", "n_oval_w_n", "n_gate", "n_sp_entry", "n_e_mid_n", "n_back_gate"]);
  const rawEdges = [
    // South & West Ring Road
    ["n_gate", "n_sp_entry"], ["n_sp_entry", "n_south_w"], ["n_south_w", "n_oval_w_s"],
    ["n_oval_w_s", "n_mech_labs"], ["n_mech_labs", "n_dh_door"], ["n_dh_door", "n_bsh_door"], ["n_dh_door", "n_oval_w_n"],
    ["n_oval_w_n", "n_nets"], ["n_nets", "n_vipt_door"], ["n_vipt_door", "n_nw_junc"], ["n_nw_junc", "n_park"],
    // Central Straight East-West Avenue (z = -42)
    ["n_oval_w_n", "n_av_w1"], ["n_av_w1", "n_canteen_door"], ["n_av_w1", "n_av_mid"],
    ["n_av_mid", "n_nb_door"], ["n_av_mid", "n_av_e1"],
    // North Perimeter Loop (around Play Ground & Sagara Block + Back Gate)
    ["n_nw_junc", "n_n_west"], ["n_n_west", "n_av_w1"], ["n_av_w1", "n_pg_s"],
    ["n_n_west", "n_n_east"], ["n_n_east", "n_e_mid_n"], ["n_e_mid_n", "n_av_e1"],
    ["n_e_mid_n", "n_back_gate"], ["n_pg_s", "n_nb_door"],
    // Diagonal Spine through Annaporna Canteen & Main Block
    ["n_sp_entry", "n_courts"], ["n_courts", "n_mb_se"], ["n_mb_se", "n_cse_door"],
    ["n_sp_entry", "n_mb_sw"], ["n_mb_sw", "n_oval_e"], ["n_oval_e", "n_mb_nw"],
    ["n_mb_nw", "n_canteen_door"], ["n_mb_nw", "n_mech_door"],
    ["n_av_mid", "n_mech_door"], ["n_mech_door", "n_food_bite"], ["n_food_bite", "n_bus"], ["n_cse_door", "n_east_mid"],
    ["n_mb_sw", "n_mb_se"],
    // East Campus Road
    ["n_av_e1", "n_bus"], ["n_bus", "n_east_mid"], ["n_east_mid", "n_school"],
    ["n_east_mid", "n_east_s"], ["n_east_s", "n_gate"],
  ];

  const edges = rawEdges.map(([a, b]) => {
    const isRoad = majorNodeSet.has(a) || majorNodeSet.has(b);
    const isShaded = a.includes("av_") || b.includes("av_") || a.includes("oval") || b.includes("oval") || a === "n_gate" || b === "n_gate";
    return [a, b, { road: isRoad, shaded: isShaded, accessible: true }];
  });

  window.VIIT_MAP_DATA = {
    meta: {
      name: "Vignan's Institute of Information Technology (VIIT)",
      location: "Beside VSEZ, Vadlapudi, Duvvada, Visakhapatnam 530049",
      lat: 17.710137,
      lng: 83.1656745,
      viewBox: [0, 0, 1200, 940],
      pxPerMeter: S,
      walkSpeedMps: 1.32,
    },

    categories: {
      academic: { label: "Academic Block", fill: "#FFFFFF", stroke: "#B6A58D", badge: "#788B62", darkFill: "#46433C", darkStroke: "#A8C99A" },
      labs:     { label: "Labs / Dept", fill: "#E8DCC5", stroke: "#B6A58D", badge: "#657B55", darkFill: "#3C3933", darkStroke: "#788B62" },
      amenity:  { label: "Canteen", fill: "#D9B58B", stroke: "#B6A58D", badge: "#C97957", darkFill: "#5E4934", darkStroke: "#D9B58B" },
      sports:   { label: "Sports & Grounds", fill: "#A8C99A", stroke: "#788B62", badge: "#657B55", darkFill: "#414B38", darkStroke: "#788B62" },
      hostel:   { label: "Hostel", fill: "#E8DCC5", stroke: "#B6A58D", badge: "#788B62", darkFill: "#444038", darkStroke: "#B6A58D" },
      parking:  { label: "Parking / Bus Bay", fill: "#E2DACB", stroke: "#B6A58D", badge: "#594F43", darkFill: "#3E3B35", darkStroke: "#948A7A" },
      landmark: { label: "Gate & School", fill: "#E5ECDD", stroke: "#788B62", badge: "#C97957", darkFill: "#414B38", darkStroke: "#C97957" },
      facility: { label: "Main Block Rooms", fill: "#EFE8D8", stroke: "#788B62", badge: "#C97957", darkFill: "#4B463C", darkStroke: "#A8C99A" },
    },

    // Outer campus slab matching viit-3d-map terrain bounds [-166,166] × [-148,148]
    boundary: poly([[-166, -148], [166, -148], [166, 148], [-166, 148]]),

    // Surrounding context from viit-3d-map (South Duvvada Road + Railway corridor)
    context: {
      railLine: [[px(-162), py(158)], [px(162), py(114)]],
      railLabel: { text: "Railway Corridor (South)", x: px(25), y: py(142), rot: -7.7 },
      extraLabels: [
        { text: "East Campus Road", x: px(92), y: py(24), rot: -90 },
        { text: "Central E–W Avenue", x: px(16), y: py(-48) },
      ],
    },

    // Major roads drawn under walkways (matching 3D map!)
    roads: [
      {
        id: "duvvada_south_road",
        points: [[px(-162), py(146)], [px(162), py(102)]],
        width: 30,
        main: true,
        label: "Duvvada Main Road",
        labelPos: [px(-82), py(137)],
        labelRot: -7.7,
      },
      {
        id: "ew_central_ave",
        points: [[px(-96), py(-42)], [px(88), py(-42)]],
        width: 22,
        main: false,
      },
      {
        id: "east_campus_road",
        points: [[px(88), py(-118)], [px(88), py(44)], [px(80), py(96)], [px(42), py(118)]],
        width: 19,
        main: false,
      },
      {
        id: "north_loop_road",
        points: [[px(-78), py(-118)], [px(88), py(-118)]],
        width: 17,
        main: false,
      },
      {
        id: "west_ring_road",
        points: [[px(-78), py(-118)], [px(-96), py(-42)], [px(-99), py(2)], [px(-92), py(66)], [px(-34), py(88)], [px(16), py(96)], [px(42), py(118)]],
        width: 16,
        main: false,
      },
    ],

    // Lawns, open yards & courtyards matching exact 3D coordinates
    landscapes: [
      // Open lawn east of VIPT (-82..-38, -112..-58)
      rBox(-82, -112, -38, -58, 8, { fill: "var(--lawn)", stroke: "var(--lawn-stroke)", sw: 1.4 }),
      // Girls Hostel lawn (-128..-76, -142..-120)
      rBox(-128, -142, -76, -120, 8, { fill: "var(--lawn)", stroke: "var(--lawn-stroke)", sw: 1.4 }),
      // Main Block rotunda inner courtyard at (24, 26)
      { type: "ellipse", cx: px(24), cy: py(26), rx: 12 * S, ry: 12 * S, fill: "var(--plaza)", stroke: "var(--plaza-stroke)", sw: 1.5 },
      // Vignan School courtyard (125..139, 22..47)
      rBox(125, 22, 139, 47, 4, { fill: "var(--garden)", stroke: "var(--lawn-stroke)", sw: 1.2 }),
      // Play Ground sandy outer area (-28..48, -112..-50)
      rBox(-28, -112, 48, -50, 8, { fill: "var(--turf-a)", stroke: "var(--plaza-stroke)", sw: 1.4 }),
      // Red outdoor court (26..46, 74..94) beside blue basketball court
      rBox(26, 74, 46, 94, 4, { fill: "var(--court-clay)", stroke: "#B16445", sw: 1.4 }),
    ],

    // Exact tree positions copied from CAMPUS_TREES in viit-3d-map/index.html
    trees: [
      [-98, 78], [-82, 86], [-48, 92], [-22, 92], [72, 94], [98, 86],
      [-98, -36], [-80, -36], [-44, -46], [6, -46], [66, -46], [96, -46],
      [-34, -68], [-34, -92], [-34, -112], [6, -124], [28, -124], [74, -124],
      [96, -110], [98, -68], [96, -54], [104, -14], [104, 18], [104, 66],
      [-22, 42], [-22, 12], [-22, -8], [18, 76], [74, 66],
      [-128, -48], [-128, -28], [-126, -122], [-108, -124], [-86, -124],
      [148, 4], [148, 74], [116, 74],
    ].map(([x, z], i) => [px(x), py(z), 7.5 + (i % 3) * 1.4]),

    // Exact 17 BLOCKS matching viit-3d-map/index.html
    places: [
      {
        id: "main_block",
        name: "VIIT Main Block (Wings A–F)",
        shortLabel: "Main Block",
        subLabel: "Radial Wings A–F · Solar",
        category: "academic",
        entryNode: "n_mb_sw",
        altNodes: ["n_mb_nw", "n_mech_door", "n_cse_door", "n_mb_se"],
        labelPos: [px(24), py(26)],
        aliases: [
          "main block", "viit", "wing a", "wing b", "wing c", "wing d", "wing e", "wing f",
          "a-01", "a-03", "a-12", "a-22", "b-01", "b-11", "c-01", "c-02", "c-03", "c-12", "c-20", "c-31", "d-01", "d-22", "e-02", "e-11", "e-21",
          "admin", "administration", "administration room", "principal", "staff room", "staffroom", "mens washroom", "men's washroom", "womens washroom", "women's washroom", "washroom", "restroom", "library", "d-wing library", "vignan dhara", "akcnb", "seminar", "mechanical", "mech", "cse", "ece", "eee", "it", "idea lab", "aicte", "dassault", "coe",
        ],
        description: "Iconic star/radial rotunda block with rooftop solar panel arrays and 6 wings (A–F):\n• Wing A (SW): Admin / Principal (A-01), Adv. Metal Forming (A-03), Faculty Staff Room (A-12, 1F), Dassault 3D Experience COE (A-22, 2F)\n• Wing B (NW): EEE & Main Ground facing (G+5F)\n• Wing C (W): Men's Washroom (C-02, G), Women's Washroom (C-03, G), Administration Room (C-12, 1F), Vignan Dhara Central Library (C-20, 2F) & AKCNB Hall (C-31, 3F)\n• Wing D (NE): Mechanical Dept (D-01) & Library (D-22, 2nd Floor)\n• Wing E (SE): CSE Dept & AICTE IDEA Lab (E-02)\n• Wing F (E–NE): East Solar Array Wing.",
        tags: ["A-12: Staff Room (1F)", "C-02: Men's Washroom", "C-03: Women's Washroom", "C-12: Admin Room (1F)", "D-22: Library (2F)", "C-20: Central Library"],
        // Central semi-circular curved spine wrapping rotunda at (24, 26)
        shape: { type: "polygon", points: arcPoly(24, 26, 10.5, 19.5, -Math.PI * 0.85, Math.PI * 0.35, 18) },
        extraShapes: [
          // Wing A (SW)
          rotBoxShape(10, 44, 34, 13.5, Math.PI * 0.72, 3),
          // Wing B (NW)
          rotBoxShape(4, 8, 30, 12.5, Math.PI * 1.25, 3),
          // Wing C (W)
          rotBoxShape(-2, 27, 26, 12.5, Math.PI * 1.01, 3),
          // Wing D (NE — Mechanical Dept & 2F Library)
          rotBoxShape(42, 4, 32, 12.5, -Math.PI * 0.28, 3),
          // Wing F (E–NE — Solar Array Wing)
          rotBoxShape(48, 22, 34, 16.5, -Math.PI * 0.12, 3),
          // Wing E (SE — CSE / AICTE IDEA Lab)
          rotBoxShape(48, 42, 30, 13, Math.PI * 0.30, 3, { fill: "#E5ECDD", stroke: "#788B62" }),
          // Solar strip accents
          rotBoxShape(48, 22, 22, 6.5, -Math.PI * 0.12, 1, { pattern: "solarPattern", sw: 0.7 }),
          rotBoxShape(42, 4, 18, 5, -Math.PI * 0.28, 1, { pattern: "solarPattern", sw: 0.7 }),
        ],
        wingLabels: [
          { text: "A · Staff", x: px(2), y: py(53) },
          { text: "B", x: px(-4), y: py(0) },
          { text: "C · Admin/WC", x: px(-15), y: py(27) },
          { text: "D · Mech/Lib", x: px(51), y: py(-5) },
          { text: "F", x: px(60), y: py(20) },
          { text: "E · CSE/IDEA", x: px(56), y: py(50) },
        ],
      },
      {
        id: "new_block",
        name: "Sagara Block (L-Shaped)",
        shortLabel: "Sagara Block",
        subLabel: "L-Shape · SA & SB Wings (5F)",
        category: "academic",
        entryNode: "n_nb_door",
        labelPos: [px(48), py(-100)],
        aliases: ["sagara", "sagara block", "new block", "l block", "sa", "sb", "sa-01", "ai", "ds", "aids", "cse ai", "cse ds"],
        description: "Large 5-story L-shaped academic block directly north of Main Block and east of Play Ground. Main entrance is on the SA side (South-West edge), with SA-Wing running East–West and SB-Wing running North–South.",
        tags: ["5 Floors", "SA Wing (N/S)", "SB Wing (E/W)", "Main Entry: SA Side", "AI & DS / CSE"],
        shape: {
          type: "polygon",
          points: poly([[12, -112], [80, -112], [80, -56], [52, -56], [52, -88], [12, -88]]),
        },
        extraShapes: [
          // SA side green entry porch
          rBox(22, -88, 34, -84.2, 2, { fill: "#788B62", stroke: "#657B55", sw: 1.2 }),
        ],
        wingLabels: [
          { text: "SA Wing", x: px(32), y: py(-99) },
          { text: "SB", x: px(66), y: py(-71) },
        ],
      },
      {
        id: "dharithri",
        name: "VIIT Darithri Block",
        shortLabel: "Darithri Block",
        subLabel: "N: DB · S: DA (5 Floors)",
        category: "academic",
        entryNode: "n_dh_door",
        labelPos: [px(-109), py(2)],
        aliases: ["dharithri", "darithri", "da", "db", "1st year", "first year", "center entry", "apssdc", "skill lab"],
        description: "Long 5-story (G + 4F) north–south block located directly west of the Main Ground with a center entrance on the east face. Rooms on the North side start with DB and rooms on the South side start with DA.",
        tags: ["5 Floors (G+4F)", "North: DB Rooms", "South: DA Rooms", "Center Entry (East)"],
        shape: rBox(-118, -30, -101, 34, 4),
        extraShapes: [
          // Center entry porch on east face
          rBox(-101, -2, -98, 6, 1.5, { fill: "#788B62", stroke: "#657B55", sw: 1.2 }),
        ],
        wingLabels: [
          { text: "DB", x: px(-109.5), y: py(-17) },
          { text: "DA", x: px(-109.5), y: py(21) },
        ],
      },
      {
        id: "bsh_dept",
        name: "Vignan's BS&H Department",
        shortLabel: "BS&H Dept",
        subLabel: "West of Darithri",
        category: "academic",
        entryNode: "n_bsh_door",
        labelPos: [px(-127), py(19)],
        aliases: ["bsh", "bs&h", "basic sciences", "humanities", "first year"],
        description: "Basic Sciences & Humanities department building attached directly to the west/southwest side of VIIT Darithri Block.",
        tags: ["BS&H Department", "West of Darithri"],
        shape: rBox(-133, 4, -118, 34, 4),
      },
      {
        id: "mech_labs",
        name: "Mechanical Labs",
        shortLabel: "Mechanical Labs",
        subLabel: "South of Darithri",
        category: "labs",
        entryNode: "n_mech_labs",
        labelPos: [px(-116), py(48)],
        aliases: ["mechanical labs", "mech labs", "workshop", "labs", "machining", "thermal"],
        description: "Mechanical engineering workshops and laboratories situated directly beside the south side of VIIT Darithri Block.",
        tags: ["Workshops", "Core Mechanical Labs", "Skylight Roof Bays"],
        shape: rBox(-130, 40, -102, 56, 4),
        extraShapes: [
          rBox(-126.2, 43, -121.8, 53, 1, { fill: "#E5ECDD", stroke: "#788B62", sw: 0.9 }),
          rBox(-118.2, 43, -113.8, 53, 1, { fill: "#E5ECDD", stroke: "#788B62", sw: 0.9 }),
          rBox(-110.2, 43, -105.8, 53, 1, { fill: "#E5ECDD", stroke: "#788B62", sw: 0.9 }),
        ],
      },
      {
        id: "vipt",
        name: "Vignan Institute (VIPT / Pharmacy)",
        shortLabel: "VIPT / Pharmacy",
        subLabel: "NW Campus Block",
        category: "academic",
        entryNode: "n_vipt_door",
        labelPos: [px(-108), py(-86)],
        aliases: ["vipt", "pharmacy", "pharmaceutical", "bpharm", "mpharm", "pharmd"],
        description: "Northwest campus block opening eastward onto the NW lawn, directly north of the Cricket Nets and Main Ground.",
        tags: ["Pharmacy Institute", "East-Facing Lawn", "NW Campus"],
        shape: {
          type: "polygon",
          points: poly([[-124, -114], [-84, -114], [-84, -96], [-104, -96], [-104, -62], [-124, -62]]),
        },
      },
      {
        id: "food_bite",
        name: "Food Bite Canteen",
        shortLabel: "Food Bite",
        subLabel: "Beside D-Wing",
        category: "amenity",
        entryNode: "n_food_bite",
        labelPos: [px(64), py(-6)],
        aliases: ["food bite", "canteen", "snacks", "tea", "coffee", "east canteen"],
        description: "Campus canteen located immediately beside Main Block (D-Wing / Mechanical Dept), between Wing D and the College Bus Parking bay.",
        tags: ["Food & Snacks", "Beside Mech Dept", "Near Bus Bay"],
        shape: rBox(59, -11, 70, -1, 3),
      },
      {
        id: "canteen",
        name: "Annaporna Canteen (C-Shaped)",
        shortLabel: "Annaporna Canteen",
        subLabel: "C-Shaped · NW of Main Block",
        category: "amenity",
        entryNode: "n_canteen_door",
        labelPos: [px(-18), py(-22)],
        aliases: ["annaporna", "annapoorna", "canteen", "cafeteria", "food", "lunch", "tiffin", "mess"],
        description: "Distinctive C-shaped curved cream building positioned immediately northwest of the Main Block and northeast of the Main Ground.",
        tags: ["Main Canteen", "C-Shaped Building", "Meals & Beverages"],
        shape: { type: "polygon", points: arcPoly(-10, -22, 6.2, 12.6, Math.PI * 0.42, Math.PI * 1.58, 12) },
      },
      {
        id: "bus_park",
        name: "College Bus Parking Bay",
        shortLabel: "Bus Parking",
        subLabel: "College Buses",
        category: "parking",
        entryNode: "n_bus",
        labelPos: [px(88), py(3)],
        aliases: ["bus", "bus bay", "bus parking", "transport", "yellow bus"],
        description: "East/northeast paved bay where yellow Vignan college buses park, immediately east of Main Block and Food Bite Canteen.",
        tags: ["Yellow Bus Fleet", "East Road Access"],
        shape: rBox(74, -14, 102, 20, 4, { pattern: "parkingPattern" }),
        extraShapes: [
          rBox(78, -9.8, 92, -6.2, 1, { fill: "#D9B58B", stroke: "#B6A58D", sw: 0.9 }),
          rBox(78, -1.8, 92, 1.8, 1, { fill: "#D9B58B", stroke: "#B6A58D", sw: 0.9 }),
          rBox(78, 6.2, 92, 9.8, 1, { fill: "#D9B58B", stroke: "#B6A58D", sw: 0.9 }),
          rBox(78, 13.2, 92, 16.8, 1, { fill: "#D9B58B", stroke: "#B6A58D", sw: 0.9 }),
        ],
      },
      {
        id: "students_parking",
        name: "Vignan's Students Parking (P)",
        shortLabel: "Students Parking",
        subLabel: "South Lot",
        category: "parking",
        entryNode: "n_sp_entry",
        labelPos: [px(9), py(104)],
        aliases: ["parking", "student parking", "students parking", "bike", "scooter", "cars", "p"],
        description: "Main student vehicle parking lot at the south edge of campus just west of the Main Gate and south of the Basketball & Sports Courts.",
        tags: ["Two-Wheelers & Cars", "Near Main Gate"],
        shape: rBox(-10, 94, 28, 114, 4, { pattern: "parkingPattern" }),
      },
      {
        id: "auto_stand",
        name: "Main Gate",
        shortLabel: "Main Gate",
        subLabel: "Primary Entry (South)",
        category: "landmark",
        entryNode: "n_gate",
        labelPos: [px(43), py(128)],
        aliases: ["main gate", "gate", "entrance", "entry", "auto stand", "security", "exit"],
        description: "Primary southern campus entrance (Main Gate) along the angled Duvvada Main Road and railway corridor.",
        tags: ["Primary Entry", "Security Checkpoint", "Duvvada Road"],
        shape: rBox(34, 114, 52, 120, 3),
      },
      {
        id: "back_gate",
        name: "Back Gate",
        shortLabel: "Back Gate",
        subLabel: "East Entry (Sagara)",
        category: "landmark",
        entryNode: "n_back_gate",
        labelPos: [px(106), py(-94)],
        aliases: ["back gate", "east gate", "secondary gate", "exit", "sagara gate"],
        description: "Secondary eastern campus entrance (Back Gate) located directly on the east side of Sagara Block.",
        tags: ["Secondary Entry", "East Side", "Beside Sagara Block"],
        shape: rBox(99, -91, 105, -77, 3),
      },
      {
        id: "oval_ground",
        name: "Main Ground (Cricket & Track)",
        shortLabel: "Main Ground",
        subLabel: "Cricket & Track",
        category: "sports",
        entryNode: "n_oval_e",
        labelPos: [px(-62), py(16)],
        aliases: ["main ground", "oval", "cricket", "track", "football", "sports", "field", "ground"],
        description: "Large north–south athletic & cricket Main Ground sitting directly between VIIT Darithri Block (west) and Main Block (east).",
        tags: ["Cricket Pitch", "Running Track", "Main Sports Field"],
        shape: { type: "ellipse", cx: px(-62), cy: py(16), rx: 35 * S, ry: 58 * S, pattern: "turfPattern" },
        extraShapes: [
          { type: "ellipse", cx: px(-62), cy: py(16), rx: 28 * S, ry: 49 * S, fill: "var(--grass-a)", stroke: "rgba(255,255,255,0.75)", sw: 1.8 },
          rBox(-64, 4, -60, 28, 1.5, { fill: "#E8DCC5", stroke: "#B6A58D", sw: 0.9 }),
        ],
      },
      {
        id: "play_ground",
        name: "Play Ground & Kabaddi Court",
        shortLabel: "Play Ground",
        subLabel: "Kabaddi Court",
        category: "sports",
        entryNode: "n_pg_s",
        labelPos: [px(6), py(-82)],
        aliases: ["play ground", "playground", "kabaddi", "kabaddi court", "north ground", "sports"],
        description: "Open rectangular sports ground directly west of Sagara Block and north of Central E–W Avenue, featuring the Kabaddi court.",
        tags: ["Kabaddi Court", "Open Sports Ground", "Beside Sagara Block"],
        shape: rBox(-20, -90, -2, -74, 3, { courtColor: "#C97957" }),
      },
      {
        id: "courts",
        name: "Basketball & Sports Courts",
        shortLabel: "Sports Courts",
        subLabel: "Basketball & Red Court",
        category: "sports",
        entryNode: "n_courts",
        labelPos: [px(52), py(82)],
        aliases: ["basketball", "courts", "sports courts", "volleyball", "red court", "blue court"],
        description: "Cluster of red and blue outdoor basketball and volleyball courts immediately southeast of Main Block, beside Students Parking.",
        tags: ["Blue Basketball Court", "Red Outdoor Court", "SE of Main Block"],
        shape: rBox(48, 72, 68, 92, 3, { courtColor: "var(--court-blue)" }),
        extraShapes: [
          { type: "ellipse", cx: px(58), cy: py(82), rx: 3 * S, ry: 3 * S, fill: "#C97957", stroke: "#fff", sw: 1 },
        ],
      },
      {
        id: "cricket_nets",
        name: "Vignan Cricket Nets",
        shortLabel: "Cricket Nets",
        subLabel: "Practice Nets",
        category: "sports",
        entryNode: "n_nets",
        labelPos: [px(-108), py(-51)],
        aliases: ["cricket nets", "nets", "practice", "batting"],
        description: "Practice cricket nets situated north of Darithri Block and south of VIPT along the west road.",
        tags: ["Cricket Practice", "North of Darithri"],
        shape: rBox(-118, -56, -98, -46, 3, { courtColor: "#788B62" }),
      },
      {
        id: "park",
        name: "Girls Hostel",
        shortLabel: "Girls Hostel",
        subLabel: "NW Campus",
        category: "hostel",
        entryNode: "n_park",
        labelPos: [px(-113), py(-136)],
        aliases: ["girls hostel", "ladies hostel", "hostel", "park", "accommodation", "nw hostel"],
        description: "Campus Girls Hostel located at the northwest edge of campus beside VIPT, surrounded by a landscaped lawn.",
        tags: ["Girls Hostel", "NW Edge", "Beside VIPT"],
        shape: rBox(-124, -144, -102, -128, 4),
      },
      {
        id: "school",
        name: "Vignan School",
        shortLabel: "Vignan School",
        subLabel: "U-Shaped · East Campus",
        category: "landmark",
        entryNode: "n_school",
        labelPos: [px(132), py(38)],
        aliases: ["school", "vignan school", "steel city", "east campus"],
        description: "Distinctive U-shaped courtyard school building (Vignan School) immediately east of the East Campus Road.",
        tags: ["U-Shaped Building", "East Campus", "Courtyard"],
        shape: {
          type: "polygon",
          points: poly([[112, 18], [124, 18], [124, 48], [140, 48], [140, 18], [152, 18], [152, 62], [112, 62]]),
        },
      },
      // Main Block Interior Room Highlights (synced 1:1 with 3D Map!)
      {
        id: "mb_staff_room",
        name: "Faculty Staff Room (A-12 · Main Block Wing A)",
        shortLabel: "A-12 Staff",
        subLabel: "Wing A · 1F",
        category: "facility",
        entryNode: "n_mb_sw",
        labelPos: [px(12), py(45)],
        aliases: ["staff room", "staffroom", "faculty room", "faculty staff room", "a-12", "a12", "teachers room", "స్టాఫ్ రూమ్", "स्टाफ रूम"],
        description: "Main Block Wing A, 1st Floor — Faculty Staff Room (Room A-12, replaced classroom slot).",
        tags: ["Room A-12", "Wing A", "1st Floor", "Staff Room"],
        shape: { type: "ellipse", cx: px(12), cy: py(45), rx: 10, ry: 10 },
      },
      {
        id: "mb_mens_washroom",
        name: "Men's Washroom (C-02 · Main Block Wing C)",
        shortLabel: "C-02 M-WC",
        subLabel: "Wing C · G",
        category: "facility",
        entryNode: "n_mb_nw",
        labelPos: [px(-8), py(21)],
        aliases: ["mens washroom", "men's washroom", "gents washroom", "boys washroom", "male toilet", "gents toilet", "c-02", "c02", "washroom", "restroom", "పురుషుల వాష్‌రూమ్", "पुरुष शौचालय"],
        description: "Main Block Wing C, Ground Floor — Men's Washroom (Room C-02, replaced classroom slot).",
        tags: ["Room C-02", "Wing C", "Ground Floor", "Men's Washroom"],
        shape: { type: "ellipse", cx: px(-8), cy: py(22), rx: 8.5, ry: 8.5 },
      },
      {
        id: "mb_womens_washroom",
        name: "Women's Washroom (C-03 · Main Block Wing C)",
        shortLabel: "C-03 W-WC",
        subLabel: "Wing C · G",
        category: "facility",
        entryNode: "n_mb_sw",
        labelPos: [px(-8), py(35)],
        aliases: ["womens washroom", "women's washroom", "ladies washroom", "girls washroom", "female toilet", "ladies toilet", "c-03", "c03", "మహిళల వాష్‌రూమ్", "महिला शौचालय"],
        description: "Main Block Wing C, Ground Floor — Women's Washroom (Room C-03, replaced classroom slot).",
        tags: ["Room C-03", "Wing C", "Ground Floor", "Women's Washroom"],
        shape: { type: "ellipse", cx: px(-8), cy: py(32), rx: 8.5, ry: 8.5 },
      },
      {
        id: "mb_admin_room",
        name: "Administration Room (C-12 · Main Block Wing C)",
        shortLabel: "C-12 Admin",
        subLabel: "Wing C · 1F",
        category: "facility",
        entryNode: "n_mb_nw",
        labelPos: [px(6), py(26)],
        aliases: ["administration room", "admin room", "administration", "admin", "office", "c-12", "c12", "c wing 1st floor", "అడ్మినిస్ట్రేషన్ రూమ్", "प्रशासन कक्ष"],
        description: "Main Block Wing C, 1st Floor — Administration Room (Room C-12) for academic records, admissions & office counter.",
        tags: ["Room C-12", "Wing C", "1st Floor", "Administration"],
        shape: { type: "ellipse", cx: px(6), cy: py(27), rx: 9.5, ry: 9.5 },
      },
      {
        id: "mb_dwing_library",
        name: "Library (D-22 · Main Block D-Wing 2nd Floor)",
        shortLabel: "D-22 Library",
        subLabel: "D-Wing · 2F",
        category: "facility",
        entryNode: "n_mech_door",
        labelPos: [px(42), py(4)],
        aliases: ["library", "d wing library", "d-wing library", "2nd floor library", "reading hall", "d-22", "d22", "books", "లైబ్రరీ", "पुस्तकालय", "लाइब्रेरी"],
        description: "Main Block D-Wing, 2nd Floor — Library & reading hall (Room D-22), alongside Vignan Dhara Central Library (C-20).",
        tags: ["Room D-22", "D-Wing", "2nd Floor", "Library"],
        shape: { type: "ellipse", cx: px(42), cy: py(4), rx: 10, ry: 10 },
      },
    ],

    nodes,
    edges,

    quickRoutes: [
      { from: "auto_stand", to: "mb_admin_room", label: "Main Gate → Admin (C-12)" },
      { from: "auto_stand", to: "mb_dwing_library", label: "Main Gate → D-Wing Library (D-22)" },
      { from: "auto_stand", to: "mb_staff_room", label: "Main Gate → Staff Room (A-12)" },
      { from: "auto_stand", to: "mb_mens_washroom", label: "Main Gate → Men's WC (C-02)" },
      { from: "auto_stand", to: "mb_womens_washroom", label: "Main Gate → Women's WC (C-03)" },
      { from: "auto_stand", to: "new_block", label: "Main Gate → Sagara Block" },
      { from: "auto_stand", to: "dharithri", label: "Main Gate → Darithri Block" },
      { from: "back_gate", to: "main_block", label: "Back Gate → Main Block" },
    ],
  };
})();
