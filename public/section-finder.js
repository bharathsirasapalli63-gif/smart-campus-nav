/* ==========================================================================
 * 360° Smart Campus — Universal Department + Section -> Room Finder
 * Works inside BOTH 2D Campus Map (/campus-2d/) and 3D Campus Map (/campus-3d/)
 * Natural Campus Design System (ZERO blue) · Multilingual EN / TE / HI
 * ========================================================================== */
(function () {
  'use strict';

  const scriptEl = document.currentScript;
  const MAP_TYPE = (scriptEl && scriptEl.getAttribute('data-map')) || (document.getElementById('campusSvg') ? '2d' : '3d');

  const I18N = {
    en: {
      pill: 'Find Section',
      title: 'Section → Room Finder',
      sub: 'Type e.g. ECE 1, ECE 2, CSE 3, IT 1 or pick below',
      searchPlaceholder: 'e.g. ece 2, cse 1, aids 3, it 2…',
      deptLabel: 'Department',
      secLabel: 'Section',
      allDepts: 'Select Dept',
      roomLabel: 'Room',
      locateBtn: 'Locate on Map',
      noMatch: 'No section found. Try ECE 1, CSE 2, IT 1, ME 1.',
      routedMsg: 'Route updated to',
      close: 'Close',
    },
    te: {
      pill: 'సెక్షన్ వెతుకు',
      title: 'సెక్షన్ → గది నంబర్',
      sub: 'ఉదా: ECE 1, ECE 2, CSE 3, IT 1 టైప్ చేయండి',
      searchPlaceholder: 'ఉదా: ece 2, cse 1, aids 3, it 2…',
      deptLabel: 'విభాగం',
      secLabel: 'సెక్షన్',
      allDepts: 'విభాగం ఎంచుకోండి',
      roomLabel: 'గది నంబర్',
      locateBtn: 'మ్యాప్‌లో చూపించు',
      noMatch: 'సెక్షన్ దొరకలేదు. ECE 1, CSE 2, IT 1 ప్రయత్నించండి.',
      routedMsg: 'మార్గం చూపుతున్నది',
      close: 'మూసివేయి',
    },
    hi: {
      pill: 'सेक्शन खोजें',
      title: 'सेक्शन → रूम नंबर',
      sub: 'जैसे: ECE 1, ECE 2, CSE 3, IT 1 टाइप करें',
      searchPlaceholder: 'जैसे: ece 2, cse 1, aids 3, it 2…',
      deptLabel: 'विभाग',
      secLabel: 'सेक्शन',
      allDepts: 'विभाग चुनें',
      roomLabel: 'कमरा',
      locateBtn: 'मैप पर दिखाएं',
      noMatch: 'कोई सेक्शन नहीं मिला। ECE 1, CSE 2, IT 1 आज़माएं।',
      routedMsg: 'मार्ग दिखाया गया',
      close: 'बंद करें',
    },
  };

  function readLang() {
    try {
      const p = new URLSearchParams(window.location.search).get('lang');
      if (p === 'en' || p === 'te' || p === 'hi') return p;
      const s = sessionStorage.getItem('campus_lang');
      if (s === 'en' || s === 'te' || s === 'hi') return s;
    } catch (_) {}
    return 'en';
  }

  const state = {
    lang: readLang(),
    open: false,
    query: '',
    dept: '',
    secId: '',
    feedback: '',
  };

  const style = document.createElement('style');
  style.textContent = `
    .sf-root {
      position: fixed;
      top: 64px;
      right: 14px;
      z-index: 9985;
      font-family: 'Inter', 'Noto Sans Telugu', 'Noto Sans Devanagari', system-ui, -apple-system, sans-serif;
    }
    .sf-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      height: 38px;
      padding: 0 14px;
      border-radius: 999px;
      border: 1px solid #B6A58D;
      background: #FFFFFF;
      color: #302E29;
      font-size: 12.5px;
      font-weight: 700;
      cursor: pointer;
      box-shadow: 0 4px 12px rgba(48, 46, 41, 0.12);
      transition: background-color 180ms ease, border-color 180ms ease, transform 180ms ease, box-shadow 180ms ease;
    }
    .sf-pill:hover {
      background: #E5ECDD;
      border-color: #788B62;
      transform: translateY(-1px);
      box-shadow: 0 0 0 4px rgba(168, 201, 154, 0.34), 0 6px 16px rgba(48, 46, 41, 0.14);
    }
    body.dark .sf-pill, html.dark .sf-pill {
      background: #3A3731;
      color: #E8DCC5;
      border-color: #788B62;
    }
    .sf-card {
      width: 310px;
      max-width: calc(100vw - 28px);
      background: #FFFFFF;
      color: #302E29;
      border: 1px solid #D8D0C1;
      border-radius: 16px;
      padding: 13px;
      box-shadow: 0 12px 30px rgba(48, 46, 41, 0.16);
      display: flex;
      flex-direction: column;
      gap: 9px;
    }
    body.dark .sf-card, html.dark .sf-card {
      background: #3A3731;
      color: #E8DCC5;
      border-color: #524D43;
    }
    .sf-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 8px;
    }
    .sf-title { font-size: 13.5px; font-weight: 800; line-height: 1.2; }
    .sf-sub { font-size: 11px; color: #594F43; margin-top: 2px; }
    body.dark .sf-sub, html.dark .sf-sub { color: #C4B9A6; }
    .sf-close {
      width: 26px; height: 26px; border-radius: 50%; border: 1px solid #D8D0C1;
      background: #F7F3E9; color: #594F43; display: grid; place-items: center;
      cursor: pointer; font-size: 12px; font-weight: 700; flex-shrink: 0;
    }
    body.dark .sf-close, html.dark .sf-close { background: #302E29; color: #E8DCC5; border-color: #524D43; }
    .sf-input, .sf-select {
      width: 100%;
      height: 36px;
      padding: 0 10px;
      border-radius: 9px;
      border: 1px solid #D8D0C1;
      background: #F7F3E9;
      color: #302E29;
      font-size: 12.5px;
      outline: none;
      transition: border-color 180ms ease, box-shadow 180ms ease;
    }
    .sf-input:focus, .sf-select:focus {
      border-color: #788B62;
      box-shadow: 0 0 0 3px rgba(168, 201, 154, 0.35);
      background: #FFFFFF;
    }
    body.dark .sf-input, body.dark .sf-select, html.dark .sf-input, html.dark .sf-select {
      background: #302E29;
      color: #E8DCC5;
      border-color: #524D43;
    }
    .sf-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
    }
    .sf-label {
      display: block;
      font-size: 10.5px;
      font-weight: 700;
      color: #594F43;
      margin-bottom: 3px;
    }
    body.dark .sf-label, html.dark .sf-label { color: #C4B9A6; }
    .sf-list {
      max-height: 156px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .sf-item {
      border: 1px solid #D8D0C1;
      background: #F7F3E9;
      border-radius: 10px;
      padding: 8px 10px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      text-align: left;
      transition: background-color 180ms ease, border-color 180ms ease, transform 180ms ease;
    }
    .sf-item:hover {
      background: #E5ECDD;
      border-color: #788B62;
      transform: translateY(-1px);
    }
    .sf-item.selected {
      background: #DCE8D4;
      border-color: #788B62;
    }
    body.dark .sf-item, html.dark .sf-item {
      background: #302E29;
      color: #E8DCC5;
      border-color: #524D43;
    }
    body.dark .sf-item:hover, body.dark .sf-item.selected, html.dark .sf-item:hover, html.dark .sf-item.selected {
      background: #414B38;
      border-color: #A8C99A;
    }
    .sf-room-pill {
      padding: 2px 8px;
      border-radius: 999px;
      background: #C97957;
      color: #FFFFFF;
      font-size: 11px;
      font-weight: 800;
      white-space: nowrap;
      flex-shrink: 0;
    }
    .sf-go {
      width: 100%;
      height: 36px;
      border-radius: 9px;
      border: none;
      background: #788B62;
      color: #FFFFFF;
      font-size: 12.5px;
      font-weight: 700;
      cursor: pointer;
      transition: background-color 180ms ease, transform 180ms ease;
    }
    .sf-go:hover:not(:disabled) { background: #657B55; transform: translateY(-1px); }
    .sf-go:disabled { opacity: 0.5; cursor: not-allowed; }
    .sf-feedback {
      font-size: 11px;
      font-weight: 700;
      padding: 6px 9px;
      border-radius: 8px;
      background: #E5ECDD;
      color: #302E29;
    }
    body.dark .sf-feedback, html.dark .sf-feedback { background: #414B38; color: #E8DCC5; }
    @media (max-width: 640px) {
      .sf-root { top: 56px; right: 10px; }
    }
  `;
  document.head.appendChild(style);

  function getAllSections() {
    return typeof window.getViitSections === 'function' ? window.getViitSections() : [];
  }

  function routeToSection(sec) {
    if (!sec) return;
    const t = I18N[state.lang] || I18N.en;

    if (MAP_TYPE === '2d') {
      // 1) Set starting gate automatically if empty (default Main Gate)
      const fromInput = document.getElementById('fromInput');
      const fromDrop = document.getElementById('fromDropdown');
      if (fromInput && !fromInput.value.trim()) {
        fromInput.value = 'Main Gate';
        fromInput.dispatchEvent(new Event('input', { bubbles: true }));
        fromInput.dispatchEvent(new Event('focus', { bubbles: true }));
        const fi = fromDrop && fromDrop.querySelector('.dd-item');
        if (fi) fi.click();
      }
      // 2) Set destination using exact section label (displays room number + routes to building)
      const toInput = document.getElementById('toInput');
      const toDrop = document.getElementById('toDropdown');
      const goBtn = document.getElementById('goBtn');
      if (toInput && toDrop) {
        toInput.value = sec.section_label;
        toInput.dispatchEvent(new Event('input', { bubbles: true }));
        toInput.dispatchEvent(new Event('focus', { bubbles: true }));
        let item = toDrop.querySelector('.dd-item');
        if (!item) {
          const targetName =
            sec.map2d_place_id === 'new_block' ? 'Sagara Block'
            : sec.map2d_place_id === 'dharithri' ? 'Darithri Block'
            : 'Main Block';
          toInput.value = targetName;
          toInput.dispatchEvent(new Event('input', { bubbles: true }));
          toInput.dispatchEvent(new Event('focus', { bubbles: true }));
          item = toDrop.querySelector('.dd-item');
        }
        if (item) {
          item.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
          item.click();
        }
        if (goBtn) goBtn.click();
      }
    } else {
      // 3D Map: route directly to the EXACT classroom room code!
      const toSearch = document.getElementById('toSearch');
      const toDrop = document.getElementById('toDropdown');
      const goBtn = document.getElementById('btnShowDirectPath');
      if (toSearch && toDrop) {
        toSearch.value = sec.map3d_target || sec.room_code;
        toSearch.dispatchEvent(new Event('input', { bubbles: true }));
        toSearch.dispatchEvent(new Event('focus', { bubbles: true }));
        const btn = toDrop.querySelector('button');
        if (btn) {
          btn.click();
          setTimeout(() => { if (goBtn) goBtn.click(); }, 90);
        }
      }
    }

    state.feedback = `${t.routedMsg}: ${sec.section_label} → ${t.roomLabel} ${sec.room_code} (${sec.building_name} · ${sec.floor_label})`;
    render();
    // Also notify Voice Agent if open
    try {
      window.dispatchEvent(new CustomEvent('viit-section-selected', { detail: sec }));
    } catch (_) {}
  }

  // Expose helper globally so Voice Agent can call it when user speaks "ECE 2"!
  window.routeToCampusSection = routeToSection;

  const root = document.createElement('div');
  root.className = 'sf-root';
  document.body.appendChild(root);

  function render() {
    const t = I18N[state.lang] || I18N.en;
    const all = getAllSections();
    const depts = Array.from(new Set(all.map(s => s.department_code))).sort();

    if (!state.open) {
      root.innerHTML = `
        <button type="button" class="sf-pill" id="sfOpenBtn" aria-label="${t.pill}">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#788B62" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
          <span>${t.pill}</span>
        </button>
      `;
      root.querySelector('#sfOpenBtn').onclick = () => { state.open = true; render(); };
      return;
    }

    let matches = all;
    if (state.query.trim()) {
      matches = typeof window.matchCampusSection === 'function'
        ? window.matchCampusSection(state.query, all)
        : all.filter(s => s.section_label.toLowerCase().includes(state.query.toLowerCase()));
    } else if (state.dept) {
      matches = all.filter(s => s.department_code === state.dept);
    }

    const deptSections = state.dept ? all.filter(s => s.department_code === state.dept) : [];
    const activeSec = matches.find(s => s.id === state.secId) || matches[0] || null;

    root.innerHTML = `
      <div class="sf-card" role="region" aria-label="${t.title}">
        <div class="sf-head">
          <div>
            <div class="sf-title">${t.title}</div>
            <div class="sf-sub">${t.sub}</div>
          </div>
          <button type="button" class="sf-close" id="sfCloseBtn" aria-label="${t.close}">✕</button>
        </div>

        <input type="text" class="sf-input" id="sfQueryInput" value="${state.query.replace(/"/g, '&quot;')}" placeholder="${t.searchPlaceholder}" autocomplete="off" />

        <div class="sf-row">
          <div>
            <label class="sf-label" for="sfDeptSel">${t.deptLabel}</label>
            <select id="sfDeptSel" class="sf-select">
              <option value="">${t.allDepts}</option>
              ${depts.map(d => `<option value="${d}" ${state.dept === d ? 'selected' : ''}>${d}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="sf-label" for="sfSecSel">${t.secLabel}</label>
            <select id="sfSecSel" class="sf-select" ${!state.dept ? 'disabled' : ''}>
              <option value="">—</option>
              ${deptSections.map(s => `<option value="${s.id}" ${state.secId === s.id ? 'selected' : ''}>${s.section_number} (${s.room_code})</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="sf-list">
          ${matches.length === 0
            ? `<div style="font-size:11.5px;color:#594F43;padding:8px 4px;text-align:center;">${t.noMatch}</div>`
            : matches.slice(0, 8).map(s => `
              <button type="button" class="sf-item ${activeSec && activeSec.id === s.id ? 'selected' : ''}" data-sec-id="${s.id}">
                <div>
                  <div style="font-size:12.5px;font-weight:800;">${s.section_label} ${s.year_label ? `<span style="font-weight:500;font-size:10.5px;opacity:0.78;">· ${s.year_label}</span>` : ''}</div>
                  <div style="font-size:10.5px;opacity:0.82;">${s.building_name} · ${s.floor_label}</div>
                </div>
                <span class="sf-room-pill">${s.room_code}</span>
              </button>
            `).join('')}
        </div>

        <button type="button" class="sf-go" id="sfGoBtn" ${!activeSec ? 'disabled' : ''}>
          ${activeSec ? `${t.locateBtn}: ${activeSec.section_label} → ${activeSec.room_code}` : t.locateBtn}
        </button>

        ${state.feedback ? `<div class="sf-feedback">${state.feedback}</div>` : ''}
      </div>
    `;

    root.querySelector('#sfCloseBtn').onclick = () => { state.open = false; render(); };

    const qInp = root.querySelector('#sfQueryInput');
    qInp.oninput = (e) => {
      state.query = e.target.value;
      state.dept = '';
      state.secId = '';
      state.feedback = '';
      render();
      const refocused = root.querySelector('#sfQueryInput');
      if (refocused) {
        refocused.focus();
        refocused.setSelectionRange(refocused.value.length, refocused.value.length);
      }
    };
    qInp.onkeydown = (e) => {
      if (e.key === 'Enter' && activeSec) {
        e.preventDefault();
        routeToSection(activeSec);
      }
    };

    root.querySelector('#sfDeptSel').onchange = (e) => {
      state.dept = e.target.value;
      state.query = '';
      state.secId = '';
      state.feedback = '';
      render();
    };

    root.querySelector('#sfSecSel').onchange = (e) => {
      state.secId = e.target.value;
      const picked = all.find(s => s.id === state.secId);
      if (picked) routeToSection(picked);
      else render();
    };

    root.querySelectorAll('[data-sec-id]').forEach(btn => {
      btn.onclick = () => {
        const picked = all.find(s => s.id === btn.getAttribute('data-sec-id'));
        if (picked) {
          state.secId = picked.id;
          routeToSection(picked);
        }
      };
    });

    root.querySelector('#sfGoBtn').onclick = () => {
      if (activeSec) routeToSection(activeSec);
    };
  }

  // Sync live language/theme changes from parent React app
  window.addEventListener('message', (event) => {
    const data = event.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'CAMPUS_LANG_CHANGE' && (data.lang === 'en' || data.lang === 'te' || data.lang === 'hi')) {
      state.lang = data.lang;
      render();
    }
    if (data.type === 'CAMPUS_SECTIONS_UPDATED' && Array.isArray(data.sections)) {
      try { localStorage.setItem('campus_sections_override_v1', JSON.stringify(data.sections)); } catch (_) {}
      render();
    }
  });

  window.addEventListener('viit-sections-updated', () => render());

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', render);
  } else {
    render();
  }
})();
