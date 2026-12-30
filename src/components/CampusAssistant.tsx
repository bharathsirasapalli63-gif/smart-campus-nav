import React, { useState } from 'react';
import { Bot, X, Send, Navigation, Phone, ShieldAlert } from 'lucide-react';
import { campusApi } from '../api';
import type { GateId } from '../types';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  text?: string;
  verified?: boolean;
  exact?: boolean;
  matchType?: 'room' | 'faculty' | 'section';
  entity?: any;
  alternatives?: Array<{ code: string; name: string; buildingName: string; floorLabel: string; map2dPlaceId?: string; map3dTarget?: string }>;
  distanceMeters?: number | null;
  estimatedMinutes?: number | null;
  helpDesk?: any;
}

interface Props {
  open: boolean;
  onClose: () => void;
  gate: GateId;
  onNavigateToRoom: (roomId: string) => void;
  onNavigateToPlaceId?: (placeId: string, label?: string) => void;
  onNavigate3DTarget?: (target: string) => void;
  t: (k: string) => string;
}

export const CampusAssistant: React.FC<Props> = ({ open, onClose, gate, onNavigateToRoom, onNavigateToPlaceId, onNavigate3DTarget, t }) => {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);

  if (!open) return null;

  const samples = [
    'DA-303',
    'DB-303',
    'Where is ECE 2?',
    'D-Wing Library',
    'Administration Room',
    "Men's Washroom",
  ];

  const ask = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed || loading) return;
    setMessages(prev => [...prev, { id: `u-${Date.now()}`, role: 'user', text: trimmed }]);
    setInput('');
    setLoading(true);
    try {
      const res = await campusApi.askAssistant(trimmed, gate);
      setMessages(prev => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          verified: res.verified,
          exact: res.exact !== false,
          matchType: res.matchType,
          entity: res.entity,
          alternatives: res.alternatives,
          distanceMeters: res.distanceMeters,
          estimatedMinutes: res.estimatedMinutes,
          helpDesk: res.helpDesk,
        },
      ]);
    } catch {
      setMessages(prev => [...prev, { id: `e-${Date.now()}`, role: 'assistant', verified: false }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="ai-modal-title">
      <div className="modal-card flex-col gap-3" style={{ maxWidth: 580, display: 'flex' }} onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div style={{ width: 38, height: 38, borderRadius: 12, background: 'var(--olive)', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Bot size={20} />
            </div>
            <div>
              <h2 id="ai-modal-title" style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>{t('aiTitle')}</h2>
              <p className="text-xs text-muted" style={{ margin: 0 }}>{t('aiSub')}</p>
            </div>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label={t('close')}>
            <X size={18} />
          </button>
        </div>

        {/* Sample quick questions */}
        <div className="flex wrap gap-2">
          {samples.map(s => (
            <button
              key={s}
              type="button"
              className="chip"
              style={{ cursor: 'pointer', fontSize: 12 }}
              onClick={() => ask(s)}
            >
              {s}
            </button>
          ))}
        </div>

        {/* Conversation */}
        <div
          className="flex-col gap-3"
          style={{
            display: 'flex',
            minHeight: 190,
            maxHeight: 310,
            overflowY: 'auto',
            padding: 12,
            borderRadius: 16,
            background: 'var(--bg)',
            border: '1px solid var(--border)',
          }}
        >
          {messages.length === 0 && (
            <div className="text-sm text-muted" style={{ margin: 'auto', textAlign: 'center', padding: 16 }}>
              <Bot size={28} style={{ opacity: 0.45, marginBottom: 6 }} />
              <div>{t('aiSub')}</div>
            </div>
          )}

          {messages.map(m => (
            <div
              key={m.id}
              style={{
                alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                maxWidth: '88%',
                padding: '10px 14px',
                borderRadius: 16,
                background: m.role === 'user' ? 'var(--olive)' : 'var(--surface-solid)',
                color: m.role === 'user' ? '#FFFFFF' : 'var(--text)',
                border: m.role === 'user' ? 'none' : '1px solid var(--border)',
                fontSize: 13.5,
              }}
            >
              {m.role === 'user' ? (
                m.text
              ) : m.verified && m.entity ? (
                <div className="flex-col gap-2" style={{ display: 'flex' }}>
                  <span className="text-xs font-bold" style={{ color: m.exact === false ? 'var(--warning)' : 'var(--success)' }}>
                    {m.matchType === 'faculty'
                      ? t('aiFoundFaculty')
                      : m.matchType === 'section'
                      ? 'Verified Section → Room Mapping'
                      : m.exact === false
                      ? 'Nearest Matching Location'
                      : t('aiFoundRoom')}
                  </span>
                  <div className="font-bold">
                    {m.matchType === 'faculty'
                      ? `${m.entity.name} — ${m.entity.roomName} (${m.entity.roomCode})`
                      : m.matchType === 'section'
                      ? `${m.entity.sectionLabel} → Room ${m.entity.roomCode}`
                      : `${m.entity.roomName} (${m.entity.roomCode})`}
                  </div>
                  <div className="text-xs text-muted">
                    {m.entity.buildingName} · {m.entity.floorLabel}
                    {m.entity.wing ? ` · ${m.entity.wing} Wing` : ''}
                    {m.entity.yearLabel ? ` · ${m.entity.yearLabel}` : ''}
                    {m.distanceMeters ? ` · ~${m.distanceMeters} m (${m.estimatedMinutes} min)` : ''}
                  </div>
                  <button
                    type="button"
                    className="btn btn-route btn-sm mt-2"
                    onClick={() => {
                      if (onNavigate3DTarget) {
                        onNavigate3DTarget(m.entity.map3dTarget || m.entity.roomCode || m.entity.roomName);
                      } else if (m.entity.map2dPlaceId && onNavigateToPlaceId) {
                        onNavigateToPlaceId(m.entity.map2dPlaceId, `${m.entity.roomCode} — ${m.entity.roomName}`);
                      } else if (m.entity.roomId) {
                        onNavigateToRoom(m.entity.roomId);
                      }
                      onClose();
                    }}
                  >
                    <Navigation size={14} />
                    {t('aiNavigateBtn')}
                  </button>
                  {m.alternatives && m.alternatives.length > 0 && (
                    <div className="flex wrap gap-1 mt-1">
                      {m.alternatives.slice(0, 3).map((alt) => (
                        <button
                          key={`${alt.code}-${alt.name}`}
                          type="button"
                          className="chip"
                          style={{ cursor: 'pointer', fontSize: 11, padding: '3px 8px' }}
                          onClick={() => {
                            if (onNavigate3DTarget) onNavigate3DTarget(alt.map3dTarget || alt.code);
                            else if (alt.map2dPlaceId && onNavigateToPlaceId) onNavigateToPlaceId(alt.map2dPlaceId, alt.code);
                            onClose();
                          }}
                        >
                          {alt.code} · {alt.buildingName}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex-col gap-2" style={{ display: 'flex' }}>
                  <div className="flex items-center gap-2 font-semibold" style={{ color: 'var(--warning)' }}>
                    <ShieldAlert size={15} />
                    <span>{t('aiUnverified')}</span>
                  </div>
                  {m.helpDesk && (
                    <a
                      href={`tel:${m.helpDesk.phone.replace(/\s+/g, '')}`}
                      className="btn btn-secondary btn-sm"
                      style={{ justifyContent: 'flex-start' }}
                    >
                      <Phone size={14} />
                      <span>{m.helpDesk.official_name}: {m.helpDesk.phone}</span>
                    </a>
                  )}
                </div>
              )}
            </div>
          ))}
          {loading && <div className="text-xs text-muted">{t('loading')}</div>}
        </div>

        <form
          onSubmit={e => {
            e.preventDefault();
            ask(input);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            className="input"
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder={t('aiPlaceholder')}
          />
          <button type="submit" className="btn btn-primary" disabled={loading || !input.trim()}>
            <Send size={16} />
            <span>{t('aiSend')}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
