import QRCode from 'qrcode';
import { PUBLIC_CAMPUS_FALLBACK } from './data/publicCampusFallback';
import { handleStaticDemoRequest } from './data/demoPreviewStore';
import { loadActiveSections, matchSection } from './data/sectionsCatalog';
import type { Lang, GateId, CampusData, CampusSection, Room, RouteResult, QrEntryData, AuthUser } from './types';

// No API keys are stored in frontend source code.
// All external AI / TTS providers must be wired through backend environment variables.

export async function apiFetch<T = any>(path: string, options: RequestInit = {}, token?: string | null): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  // If already in a static demo session (GitHub Pages), keep talking to the demo store consistently
  if (token && token.startsWith('demo-')) {
    return handleStaticDemoRequest<T>(path, options, token);
  }

  let res: Response;
  try {
    res = await fetch(path, { ...options, headers });
  } catch {
    return handleStaticDemoRequest<T>(path, options, token);
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return handleStaticDemoRequest<T>(path, options, token);
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err: any = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data as T;
}

function getBaseAppUrl(origin?: string): string {
  if (origin && origin.startsWith('http')) return origin.replace(/\/$/, '');
  if (typeof window !== 'undefined') {
    return `${window.location.origin}${window.location.pathname}`.replace(/\/index\.html$/, '').replace(/\/$/, '');
  }
  return 'https://bharathsirasapalli63-gif.github.io/smart-campus-nav';
}

function localVerifiedAssistant(question: string) {
  const q = question.toLowerCase();
  const helpDesk = PUBLIC_CAMPUS_FALLBACK.helplines.find(h => h.office_key === 'reception') || PUBLIC_CAMPUS_FALLBACK.helplines[0];

  // 1) Check Department + Section -> Room Number FIRST (e.g., "Where is ECE 2?", "ece 1", "cse 3")
  const hasSecNum = /\b([a-z&]{2,6})\s*[-–]?\s*([1-9]|[a-e])\b/i.test(q.replace(/[?.!]/g, ''));
  if (hasSecNum) {
    const secHits = matchSection(question);
    if (secHits.length > 0) {
      const sec = secHits[0];
      const linkedRoom = PUBLIC_CAMPUS_FALLBACK.rooms.find(r => r.room_code.toLowerCase() === sec.room_code.toLowerCase()) || null;
      return {
        verified: true,
        matchType: 'section' as const,
        entity: {
          sectionId: sec.id,
          sectionLabel: sec.section_label,
          departmentCode: sec.department_code,
          sectionNumber: sec.section_number,
          yearLabel: sec.year_label,
          roomId: linkedRoom?.id || null,
          roomCode: sec.room_code,
          roomName: `${sec.section_label} Classroom`,
          buildingName: sec.building_name,
          floorLabel: sec.floor_label,
          map2dPlaceId: sec.map2d_place_id,
          map3dTarget: sec.map3d_target || sec.room_code,
        },
        distanceMeters: null,
        estimatedMinutes: null,
        provider: 'verified-static-directory',
      };
    }
  }

  const rules: Array<{ keys: string[]; match: (r: Room) => boolean }> = [
    { keys: ['staff room', 'staffroom', 'faculty room', 'a-12'], match: r => r.room_code === 'A-12' },
    { keys: ["men's washroom", 'mens washroom', 'gents washroom', 'boys washroom', 'c-02'], match: r => r.room_code === 'C-02' },
    { keys: ["women's washroom", 'womens washroom', 'ladies washroom', 'girls washroom', 'c-03'], match: r => r.room_code === 'C-03' },
    { keys: ['administration room', 'admin room', 'c wing 1st', 'c-wing 1st', 'c-12'], match: r => r.room_code === 'C-12' },
    { keys: ['d-wing library', 'd wing library', '2nd floor library', 'd-22'], match: r => r.room_code === 'D-22' },
    { keys: ['principal', 'admin', 'admission', 'office'], match: r => r.room_code === 'A-01' },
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
    { keys: ['darithri', 'it department', 'mca'], match: r => r.room_code === 'DA-206' },
    { keys: ['washroom', 'restroom', 'toilet'], match: r => r.room_type === 'washroom' },
    { keys: ['seminar', 'auditorium', 'akcnb'], match: r => r.room_code === 'C-31' },
    { keys: ['placement', 'crt'], match: r => r.room_code === 'C-11' },
    { keys: ['hostel'], match: r => r.room_code === 'GH-01' },
    { keys: ['sport', 'basketball', 'volleyball', 'court'], match: r => r.room_code === 'SC-01' },
    { keys: ['pharmacy', 'vipt'], match: r => r.room_code === 'VP-01' },
    { keys: ['bs&h', 'bsh', 'humanities'], match: r => r.room_code === 'BSH-01' },
  ];

  let matched = PUBLIC_CAMPUS_FALLBACK.rooms.find(rm => q.includes(rm.room_code.toLowerCase())) || null;
  if (!matched) {
    for (const rule of rules) {
      if (rule.keys.some(k => q.includes(k))) {
        matched = PUBLIC_CAMPUS_FALLBACK.rooms.find(rule.match) || null;
        if (matched) break;
      }
    }
  }
  if (!matched) {
    const tokens = q.split(/\W+/).filter(t => t.length > 3);
    matched = PUBLIC_CAMPUS_FALLBACK.rooms.find(rm => tokens.some(t => rm.name.toLowerCase().includes(t))) || null;
  }

  if (!matched) {
    return { verified: false, helpDesk, provider: 'verified-static-directory' };
  }
  return {
    verified: true,
    matchType: 'room' as const,
    entity: {
      roomId: matched.id,
      roomCode: matched.room_code,
      roomName: matched.name,
      buildingName: matched.building_name,
      floorLabel: matched.floor_label,
      departmentName: matched.department_name,
      description: matched.description,
    },
    distanceMeters: null,
    estimatedMinutes: null,
    provider: 'verified-static-directory',
  };
}

export const campusApi = {
  getQrCodes: async (origin?: string): Promise<QrEntryData> => {
    const baseUrl = getBaseAppUrl(origin);
    try {
      return await apiFetch<QrEntryData>(`/api/qr?origin=${encodeURIComponent(baseUrl)}`);
    } catch {
      const mainUrl = `${baseUrl}/?gate=main`;
      const backUrl = `${baseUrl}/?gate=back`;
      const [mainQr, backQr] = await Promise.all([
        QRCode.toDataURL(mainUrl, { width: 280, margin: 2, color: { dark: '#302E29', light: '#F7F3E9' } }),
        QRCode.toDataURL(backUrl, { width: 280, margin: 2, color: { dark: '#302E29', light: '#F7F3E9' } }),
      ]);
      return {
        main: { gate: 'main', label: 'Main Gate', url: mainUrl, qrDataUrl: mainQr },
        back: { gate: 'back', label: 'Back Gate', url: backUrl, qrDataUrl: backQr },
      };
    }
  },
  getCampus: async (): Promise<CampusData> => {
    try {
      return await apiFetch<CampusData>('/api/campus');
    } catch {
      return { ...PUBLIC_CAMPUS_FALLBACK, sections: loadActiveSections() };
    }
  },
  getSections: async (q?: string): Promise<{ sections: CampusSection[] }> => {
    try {
      const qs = q ? `?q=${encodeURIComponent(q)}` : '';
      return await apiFetch<{ sections: CampusSection[] }>(`/api/sections${qs}`);
    } catch {
      const all = loadActiveSections();
      return { sections: q ? matchSection(q, all) : all };
    }
  },
  search: (q: string, category?: string) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (category) params.set('category', category);
    return apiFetch<{ results: Room[] }>(`/api/search?${params.toString()}`);
  },
  navigate: (gate: GateId, destinationRoomId: string, accessibleOnly = false) =>
    apiFetch<RouteResult>('/api/navigate', {
      method: 'POST',
      body: JSON.stringify({ gate, destinationRoomId, accessibleOnly }),
    }),
  askAssistant: async (question: string, gate: GateId) => {
    try {
      return await apiFetch<any>('/api/assistant', {
        method: 'POST',
        body: JSON.stringify({ question, gate }),
      });
    } catch {
      return localVerifiedAssistant(question);
    }
  },
  reportPath: (payload: { title: string; edgeLabel?: string; building?: string; reason: string; reporterName?: string }) =>
    apiFetch('/api/reports/path', { method: 'POST', body: JSON.stringify(payload) }),
  login: (identifier: string, password: string, expectedRole: 'faculty' | 'management') =>
    apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password, expectedRole }),
    }),
  forgotPassword: (email: string) =>
    apiFetch('/api/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }),
};

export async function speak(text: string, language: Lang, muted = false): Promise<void> {
  if (muted || typeof window === 'undefined') return;
  try {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const localeMap: Record<Lang, string> = {
        en: 'en-IN',
        te: 'te-IN',
        hi: 'hi-IN',
      };
      utterance.lang = localeMap[language] || 'en-IN';
      utterance.rate = 0.96;
      const voices = window.speechSynthesis.getVoices();
      const match = voices.find(v => v.lang.toLowerCase().startsWith(language));
      if (match) utterance.voice = match;
      window.speechSynthesis.speak(utterance);
    }
  } catch {
    // Graceful silence if browser blocks autoplay speech
  }
}

export function stopSpeaking() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}
