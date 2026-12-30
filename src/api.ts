import QRCode from 'qrcode';
import { PUBLIC_CAMPUS_FALLBACK } from './data/publicCampusFallback';
import { handleStaticDemoRequest } from './data/demoPreviewStore';
import { loadActiveSections, matchSection } from './data/sectionsCatalog';
import { fuzzyFindCampusLocations } from './data/fullRoomsCatalog';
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

function map2dPlaceForBlock(blockId: string, roomCode?: string): string {
  if (roomCode === 'A-12') return 'mb_staff_room';
  if (roomCode === 'C-02') return 'mb_mens_washroom';
  if (roomCode === 'C-03') return 'mb_womens_washroom';
  if (roomCode === 'C-12') return 'mb_admin_room';
  if (roomCode === 'D-22') return 'mb_dwing_library';
  if (blockId === 'new_block') return 'new_block';
  if (blockId === 'dharithri') return 'dharithri';
  if (blockId === 'canteen') return 'canteen';
  if (blockId === 'food_bite') return 'food_bite';
  if (blockId === 'mech_labs') return 'mech_labs';
  if (blockId === 'bsh_dept') return 'bsh_dept';
  if (blockId === 'vipt') return 'vipt';
  if (blockId === 'students_parking') return 'students_parking';
  if (blockId === 'bus_parking') return 'bus_parking';
  if (blockId === 'courts') return 'courts';
  if (blockId === 'park') return 'park';
  if (blockId === 'school') return 'school';
  if (blockId === 'main_ground') return 'main_ground';
  if (blockId === 'play_ground') return 'play_ground';
  if (blockId === 'auto_stand') return 'auto_stand';
  if (blockId === 'back_gate') return 'back_gate';
  return 'main_block';
}

function localVerifiedAssistant(question: string) {
  const q = question.toLowerCase();
  const helpDesk = PUBLIC_CAMPUS_FALLBACK.helplines.find(h => h.office_key === 'reception') || PUBLIC_CAMPUS_FALLBACK.helplines[0];

  // 1) Check Department + Section -> Room Number FIRST (e.g., "Where is ECE 2?", "ece 1", "cse 3")
  const hasDeptAndSec = /\b(ece|cse|it|me|mech|eee|mca|fe|aids|ai&ds|cai|cds|cse-ai|cse-ds|ఈసీఈ|ఈసిఈ|ईसीई|సిఎస్ఇ|సీఎస్ఈ|सीएसई|ఐటీ|आईटी)\s*[-–]?\s*([1-9]|[a-e])\b/i.test(q.replace(/[?.!]/g, ''));
  if (hasDeptAndSec) {
    const secHits = matchSection(question);
    if (secHits.length > 0) {
      const sec = secHits[0];
      const linkedRoom = PUBLIC_CAMPUS_FALLBACK.rooms.find(r => r.room_code.toLowerCase() === sec.room_code.toLowerCase()) || null;
      return {
        verified: true,
        exact: true,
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
        provider: 'verified-offline-catalog',
      };
    }
  }

  // 2) Check complete 326-room + 18-block fuzzy catalog (handles DA-303, DB-303, typos, nearest matches!)
  const fHits = fuzzyFindCampusLocations(question, { limit: 4 });
  if (fHits.length > 0) {
    const top = fHits[0];
    const linkedRoom = PUBLIC_CAMPUS_FALLBACK.rooms.find(r => r.room_code.toLowerCase() === top.code.toLowerCase()) || null;
    const place2d = map2dPlaceForBlock(top.block, top.kind === 'room' ? top.code : undefined);
    return {
      verified: true,
      exact: top.exact,
      matchType: 'room' as const,
      entity: {
        roomId: linkedRoom?.id || null,
        roomCode: top.code,
        roomName: top.name,
        buildingName: top.building_name,
        floorLabel: top.floor_label,
        wing: top.wing,
        departmentName: top.dept,
        description: top.desc,
        map2dPlaceId: place2d,
        map3dTarget: top.kind === 'room' ? top.code : top.name,
      },
      alternatives: fHits.slice(1).map(h => ({
        code: h.code,
        name: h.name,
        buildingName: h.building_short,
        floorLabel: h.floor_label,
        map2dPlaceId: map2dPlaceForBlock(h.block, h.kind === 'room' ? h.code : undefined),
        map3dTarget: h.kind === 'room' ? h.code : h.name,
      })),
      distanceMeters: null,
      estimatedMinutes: null,
      provider: 'verified-offline-catalog',
    };
  }

  return { verified: false, helpDesk, provider: 'verified-offline-catalog' };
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
      const res = await apiFetch<any>('/api/assistant', {
        method: 'POST',
        body: JSON.stringify({ question, gate }),
      });
      if (res && res.verified) return res;
      const local = localVerifiedAssistant(question);
      return local.verified ? local : res;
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
