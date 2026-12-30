/* Shared VIIT Duvvada Department + Section -> Room Number Directory & Smart Matcher */
(function () {
  const DEFAULT_SECTIONS = [
  {
    "id": "sec-ece-1",
    "department_code": "ECE",
    "section_number": "1",
    "section_label": "ECE 1",
    "year_label": "2nd Year",
    "room_code": "A-11",
    "building_name": "VIIT Main Block",
    "floor_label": "1st Floor",
    "map2d_place_id": "main_block",
    "map3d_target": "A-11",
    "aliases": "ece 1,ece1,ece-1,ece a,ece-a,ecea,ఈసీఈ 1,ఈసిఈ 1,ईसीई 1"
  },
  {
    "id": "sec-ece-2",
    "department_code": "ECE",
    "section_number": "2",
    "section_label": "ECE 2",
    "year_label": "2nd Year",
    "room_code": "B-11",
    "building_name": "VIIT Main Block",
    "floor_label": "1st Floor",
    "map2d_place_id": "main_block",
    "map3d_target": "B-11",
    "aliases": "ece 2,ece2,ece-2,ece b,ece-b,eceb,ఈసీఈ 2,ఈసిఈ 2,ईसीई 2"
  },
  {
    "id": "sec-ece-3",
    "department_code": "ECE",
    "section_number": "3",
    "section_label": "ECE 3",
    "year_label": "3rd Year",
    "room_code": "A-31",
    "building_name": "VIIT Main Block",
    "floor_label": "3rd Floor",
    "map2d_place_id": "main_block",
    "map3d_target": "A-31",
    "aliases": "ece 3,ece3,ece-3,ece c,ece-c,ecec,ఈసీఈ 3,ఈసిఈ 3,ईसीई 3"
  },
  {
    "id": "sec-cse-1",
    "department_code": "CSE",
    "section_number": "1",
    "section_label": "CSE 1",
    "year_label": "2nd Year",
    "room_code": "E-11",
    "building_name": "VIIT Main Block",
    "floor_label": "1st Floor",
    "map2d_place_id": "main_block",
    "map3d_target": "E-11",
    "aliases": "cse 1,cse1,cse-1,cse a,cse-a,csea,సిఎస్ఇ 1,సీఎస్ఈ 1,सीएसई 1"
  },
  {
    "id": "sec-cse-2",
    "department_code": "CSE",
    "section_number": "2",
    "section_label": "CSE 2",
    "year_label": "2nd Year",
    "room_code": "E-21",
    "building_name": "VIIT Main Block",
    "floor_label": "2nd Floor",
    "map2d_place_id": "main_block",
    "map3d_target": "E-21",
    "aliases": "cse 2,cse2,cse-2,cse b,cse-b,cseb,సిఎస్ఇ 2,సీఎస్ఈ 2,सीएसई 2"
  },
  {
    "id": "sec-cse-3",
    "department_code": "CSE",
    "section_number": "3",
    "section_label": "CSE 3",
    "year_label": "3rd Year",
    "room_code": "E-31",
    "building_name": "VIIT Main Block",
    "floor_label": "3rd Floor",
    "map2d_place_id": "main_block",
    "map3d_target": "E-31",
    "aliases": "cse 3,cse3,cse-3,cse c,cse-c,csec,సిఎస్ఇ 3,సీఎస్ఈ 3,सीएसई 3"
  },
  {
    "id": "sec-cse-4",
    "department_code": "CSE",
    "section_number": "4",
    "section_label": "CSE 4",
    "year_label": "4th Year",
    "room_code": "E-02",
    "building_name": "VIIT Main Block",
    "floor_label": "Ground Floor",
    "map2d_place_id": "main_block",
    "map3d_target": "E-02",
    "aliases": "cse 4,cse4,cse-4,cse d,cse-d,csed,idea lab,సిఎస్ఇ 4,सीएसई 4"
  },
  {
    "id": "sec-aids-1",
    "department_code": "AI&DS",
    "section_number": "1",
    "section_label": "AI&DS 1",
    "year_label": "2nd Year",
    "room_code": "SA-11",
    "building_name": "Sagara Block",
    "floor_label": "1st Floor",
    "map2d_place_id": "new_block",
    "map3d_target": "SA-11",
    "aliases": "aids 1,ai&ds 1,ai ds 1,aids1,ai&ds-1,aids a,ai1"
  },
  {
    "id": "sec-aids-2",
    "department_code": "AI&DS",
    "section_number": "2",
    "section_label": "AI&DS 2",
    "year_label": "2nd Year",
    "room_code": "SA-12",
    "building_name": "Sagara Block",
    "floor_label": "1st Floor",
    "map2d_place_id": "new_block",
    "map3d_target": "SA-12",
    "aliases": "aids 2,ai&ds 2,ai ds 2,aids2,ai&ds-2,aids b,ai2"
  },
  {
    "id": "sec-aids-3",
    "department_code": "AI&DS",
    "section_number": "3",
    "section_label": "AI&DS 3",
    "year_label": "3rd Year",
    "room_code": "SA-21",
    "building_name": "Sagara Block",
    "floor_label": "2nd Floor",
    "map2d_place_id": "new_block",
    "map3d_target": "SA-21",
    "aliases": "aids 3,ai&ds 3,ai ds 3,aids3,ai&ds-3,aids c,ai3"
  },
  {
    "id": "sec-cai-1",
    "department_code": "CSE-AI",
    "section_number": "1",
    "section_label": "CSE-AI 1",
    "year_label": "2nd Year",
    "room_code": "SB-12",
    "building_name": "Sagara Block",
    "floor_label": "1st Floor",
    "map2d_place_id": "new_block",
    "map3d_target": "SB-12",
    "aliases": "cse ai 1,cse-ai 1,cai 1,cai1,cseai1"
  },
  {
    "id": "sec-cai-2",
    "department_code": "CSE-AI",
    "section_number": "2",
    "section_label": "CSE-AI 2",
    "year_label": "2nd Year",
    "room_code": "SA-15",
    "building_name": "Sagara Block",
    "floor_label": "1st Floor",
    "map2d_place_id": "new_block",
    "map3d_target": "SA-15",
    "aliases": "cse ai 2,cse-ai 2,cai 2,cai2,cseai2"
  },
  {
    "id": "sec-cds-1",
    "department_code": "CSE-DS",
    "section_number": "1",
    "section_label": "CSE-DS 1",
    "year_label": "2nd Year",
    "room_code": "SA-22",
    "building_name": "Sagara Block",
    "floor_label": "2nd Floor",
    "map2d_place_id": "new_block",
    "map3d_target": "SA-22",
    "aliases": "cse ds 1,cse-ds 1,cds 1,cds1,cseds1"
  },
  {
    "id": "sec-cds-2",
    "department_code": "CSE-DS",
    "section_number": "2",
    "section_label": "CSE-DS 2",
    "year_label": "2nd Year",
    "room_code": "SB-15",
    "building_name": "Sagara Block",
    "floor_label": "1st Floor",
    "map2d_place_id": "new_block",
    "map3d_target": "SB-15",
    "aliases": "cse ds 2,cse-ds 2,cds 2,cds2,cseds2"
  },
  {
    "id": "sec-it-1",
    "department_code": "IT",
    "section_number": "1",
    "section_label": "IT 1",
    "year_label": "2nd Year",
    "room_code": "DA-202",
    "building_name": "VIIT Darithri Block",
    "floor_label": "2nd Floor",
    "map2d_place_id": "dharithri",
    "map3d_target": "DA-202",
    "aliases": "it 1,it1,it-1,it a,it-a,ita,ఐటీ 1,आईटी 1"
  },
  {
    "id": "sec-it-2",
    "department_code": "IT",
    "section_number": "2",
    "section_label": "IT 2",
    "year_label": "2nd Year",
    "room_code": "DA-203",
    "building_name": "VIIT Darithri Block",
    "floor_label": "2nd Floor",
    "map2d_place_id": "dharithri",
    "map3d_target": "DA-203",
    "aliases": "it 2,it2,it-2,it b,it-b,itb,ఐటీ 2,आईटी 2"
  },
  {
    "id": "sec-it-3",
    "department_code": "IT",
    "section_number": "3",
    "section_label": "IT 3",
    "year_label": "3rd Year",
    "room_code": "DA-302",
    "building_name": "VIIT Darithri Block",
    "floor_label": "3rd Floor",
    "map2d_place_id": "dharithri",
    "map3d_target": "DA-302",
    "aliases": "it 3,it3,it-3,it c,it-c,itc,ఐటీ 3,आईटी 3"
  },
  {
    "id": "sec-mca-1",
    "department_code": "MCA",
    "section_number": "1",
    "section_label": "MCA 1",
    "year_label": "1st Year",
    "room_code": "DB-201",
    "building_name": "VIIT Darithri Block",
    "floor_label": "2nd Floor",
    "map2d_place_id": "dharithri",
    "map3d_target": "DB-201",
    "aliases": "mca 1,mca1,mca-1,mca a,mca-a"
  },
  {
    "id": "sec-mca-2",
    "department_code": "MCA",
    "section_number": "2",
    "section_label": "MCA 2",
    "year_label": "2nd Year",
    "room_code": "DB-205",
    "building_name": "VIIT Darithri Block",
    "floor_label": "2nd Floor",
    "map2d_place_id": "dharithri",
    "map3d_target": "DB-205",
    "aliases": "mca 2,mca2,mca-2,mca b,mca-b"
  },
  {
    "id": "sec-me-1",
    "department_code": "ME",
    "section_number": "1",
    "section_label": "ME 1",
    "year_label": "2nd Year",
    "room_code": "D-11",
    "building_name": "VIIT Main Block",
    "floor_label": "1st Floor",
    "map2d_place_id": "main_block",
    "map3d_target": "D-11",
    "aliases": "me 1,me1,me-1,mech 1,mech1,mechanical 1,me a,mech a"
  },
  {
    "id": "sec-me-2",
    "department_code": "ME",
    "section_number": "2",
    "section_label": "ME 2",
    "year_label": "3rd Year",
    "room_code": "D-21",
    "building_name": "VIIT Main Block",
    "floor_label": "2nd Floor",
    "map2d_place_id": "main_block",
    "map3d_target": "D-21",
    "aliases": "me 2,me2,me-2,mech 2,mech2,mechanical 2,me b,mech b"
  },
  {
    "id": "sec-me-3",
    "department_code": "ME",
    "section_number": "3",
    "section_label": "ME 3",
    "year_label": "4th Year",
    "room_code": "D-01",
    "building_name": "VIIT Main Block",
    "floor_label": "Ground Floor",
    "map2d_place_id": "main_block",
    "map3d_target": "D-01",
    "aliases": "me 3,me3,me-3,mech 3,mech3,mechanical 3,me c,mech c"
  },
  {
    "id": "sec-eee-1",
    "department_code": "EEE",
    "section_number": "1",
    "section_label": "EEE 1",
    "year_label": "2nd Year",
    "room_code": "B-01",
    "building_name": "VIIT Main Block",
    "floor_label": "Ground Floor",
    "map2d_place_id": "main_block",
    "map3d_target": "B-01",
    "aliases": "eee 1,eee1,eee-1,eee a,eee-a"
  },
  {
    "id": "sec-eee-2",
    "department_code": "EEE",
    "section_number": "2",
    "section_label": "EEE 2",
    "year_label": "3rd Year",
    "room_code": "B-11",
    "building_name": "VIIT Main Block",
    "floor_label": "1st Floor",
    "map2d_place_id": "main_block",
    "map3d_target": "B-11",
    "aliases": "eee 2,eee2,eee-2,eee b,eee-b"
  },
  {
    "id": "sec-fe-1",
    "department_code": "FE",
    "section_number": "1",
    "section_label": "FE 1",
    "year_label": "1st Year",
    "room_code": "DB-101",
    "building_name": "VIIT Darithri Block",
    "floor_label": "1st Floor",
    "map2d_place_id": "dharithri",
    "map3d_target": "DB-101",
    "aliases": "fe 1,fe1,fe-1,first year 1,1st year 1,fe a"
  },
  {
    "id": "sec-fe-2",
    "department_code": "FE",
    "section_number": "2",
    "section_label": "FE 2",
    "year_label": "1st Year",
    "room_code": "DB-103",
    "building_name": "VIIT Darithri Block",
    "floor_label": "1st Floor",
    "map2d_place_id": "dharithri",
    "map3d_target": "DB-103",
    "aliases": "fe 2,fe2,fe-2,first year 2,1st year 2,fe b"
  },
  {
    "id": "sec-fe-3",
    "department_code": "FE",
    "section_number": "3",
    "section_label": "FE 3",
    "year_label": "1st Year",
    "room_code": "DA-101",
    "building_name": "VIIT Darithri Block",
    "floor_label": "1st Floor",
    "map2d_place_id": "dharithri",
    "map3d_target": "DA-101",
    "aliases": "fe 3,fe3,fe-3,first year 3,1st year 3,fe c"
  }
];

  function getActiveSections() {
    try {
      const override = localStorage.getItem("campus_sections_override_v1");
      if (override) {
        const parsed = JSON.parse(override);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (_) {}
    return DEFAULT_SECTIONS;
  }

  function normalize(str) {
    return String(str || "")
      .toLowerCase()
      .replace(/[_–—-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function letterToNum(ch) {
    const map = { a: "1", b: "2", c: "3", d: "4", e: "5" };
    return map[ch] || ch;
  }

  function matchCampusSection(rawQuery, listOverride) {
    const list = listOverride || getActiveSections();
    const q = normalize(rawQuery);
    if (!q) return [];
    const compact = q.replace(/\s+/g, "");

    const scored = [];
    for (const sec of list) {
      const labelNorm = normalize(sec.section_label);
      const labelCompact = labelNorm.replace(/\s+/g, "");
      const deptNorm = normalize(sec.department_code);
      const roomNorm = normalize(sec.room_code);
      const aliasList = String(sec.aliases || "")
        .split(",")
        .map(a => normalize(a))
        .filter(Boolean);

      let score = 0;
      if (q === labelNorm || compact === labelCompact) score = 100;
      else if (aliasList.some(a => a === q || a.replace(/\s+/g, "") === compact)) score = 95;
      else if (q === roomNorm || compact === roomNorm.replace(/\s+/g, "")) score = 90;
      else if (aliasList.some(a => q.includes(a))) score = 84;
      else if (labelNorm.includes(q) || labelCompact.includes(compact)) score = 74;
      else if (deptNorm === q || deptNorm.includes(q)) score = 60;
      else {
        // Smart "dept letter/number" check, e.g. "ece 2", "mech 1", "ai ds 3"
        const m = q.match(/^([a-z& ]+?)\s*([1-9]|[a-e])$/);
        if (m) {
          const dPart = m[1].replace(/\s+/g, "");
          const nPart = letterToNum(m[2]);
          const secDeptCompact = deptNorm.replace(/[^a-z0-9&]/g, "");
          if ((secDeptCompact === dPart || (dPart === "mech" && secDeptCompact === "me") || (dPart === "aids" && secDeptCompact === "ai&ds")) && sec.section_number === nPart) {
            score = 92;
          }
        }
      }

      if (score > 0) scored.push({ sec, score });
    }

    scored.sort((a, b) => b.score - a.score || a.sec.section_label.localeCompare(b.sec.section_label));
    return scored.map(x => x.sec);
  }

  window.VIIT_SECTIONS_DEFAULT = DEFAULT_SECTIONS;
  window.getViitSections = getActiveSections;
  window.matchCampusSection = matchCampusSection;

  // Refresh silently from real backend /api/sections when available
  if (typeof fetch === "function") {
    fetch("/api/sections")
      .then(r => (r.headers.get("content-type") || "").includes("application/json") ? r.json() : null)
      .then(data => {
        if (data && Array.isArray(data.sections) && data.sections.length > 0) {
          window.VIIT_SECTIONS_LIVE = data.sections;
          try { localStorage.setItem("campus_sections_override_v1", JSON.stringify(data.sections)); } catch (_) {}
          window.dispatchEvent(new CustomEvent("viit-sections-updated", { detail: data.sections }));
        }
      })
      .catch(() => {});
  }
})();
