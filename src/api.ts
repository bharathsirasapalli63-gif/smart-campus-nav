import type { Lang, GateId, CampusData, Room, RouteResult, QrEntryData, AuthUser } from './types';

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
  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err: any = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data as T;
}

export const campusApi = {
  getQrCodes: (origin?: string) =>
    apiFetch<QrEntryData>(`/api/qr${origin ? `?origin=${encodeURIComponent(origin)}` : ''}`),
  getCampus: () => apiFetch<CampusData>('/api/campus'),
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
  askAssistant: (question: string, gate: GateId) =>
    apiFetch<any>('/api/assistant', {
      method: 'POST',
      body: JSON.stringify({ question, gate }),
    }),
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

/**
 * Modular voice output function: speak(text, language)
 * Ready to connect to a secure server-side TTS endpoint (/api/tts) once API keys are configured.
 * Uses browser SpeechSynthesis as a zero-key fallback.
 */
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
