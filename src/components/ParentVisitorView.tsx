import React, { useState } from 'react';
import { Bot, Navigation, Phone } from 'lucide-react';
import { Campus2DMap } from './Campus2DMap';
import { CampusAssistant } from './CampusAssistant';
import type { CampusData, GateId, Lang } from '../types';

interface Props {
  campus: CampusData;
  gate: GateId;
  lang: Lang;
  t: (k: string, params?: Record<string, string>) => string;
}

// Map backend DB building IDs to exact place IDs in uploaded public/campus-2d/campus-data.js
const BLDG_TO_2D_PLACE: Record<string, string> = {
  'bldg-main': 'main_block',
  'bldg-sagara': 'new_block',
  'bldg-dharithri': 'dharithri',
  'bldg-bsh': 'bsh_dept',
  'bldg-mech': 'mech_labs',
  'bldg-vipt': 'vipt',
  'bldg-annaporna': 'canteen',
  'bldg-foodbite': 'food_bite',
  'bldg-parking': 'students_parking',
  'bldg-sports': 'courts',
  'bldg-hostel': 'park',
};

export const ParentVisitorView: React.FC<Props> = ({ campus, gate, lang, t }) => {
  const [toPlaceId, setToPlaceId] = useState<string | null>(null);
  const [aiOpen, setAiOpen] = useState(false);

  const navigateToRoom = (roomId: string) => {
    const room = campus.rooms.find(r => r.id === roomId);
    if (!room) return;
    const mapped = BLDG_TO_2D_PLACE[room.building_id] || 'main_block';
    setToPlaceId(mapped);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToPlaceId = (placeId: string) => {
    setToPlaceId(placeId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <main className="page-wrap-wide" style={{ paddingTop: 12, paddingBottom: 88 }}>
      {/* Strictly the user's uploaded 4-file 2D Campus Map */}
      <Campus2DMap gate={gate} lang={lang} toPlaceId={toPlaceId} height="calc(100vh - 104px)" />

      {/* Official Helplines */}
      <section className="card-solid p-5 mt-4">
        <div className="mb-3">
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>{t('helplinesTitle')}</h2>
          <p className="text-xs text-muted" style={{ margin: '2px 0 0' }}>{t('helplinesSub')}</p>
        </div>
        <div className="helpline-grid">
          {campus.helplines.map(hp => (
            <div
              key={hp.id}
              style={{
                padding: 14,
                borderRadius: 16,
                background: 'var(--bg)',
                border: '1px solid var(--border)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-bold text-sm">{hp.official_name}</span>
                  {hp.is_emergency === 1 && <span className="badge badge-blocked">{t('emergencyBadge')}</span>}
                </div>
                <div className="text-xs text-muted">{hp.location_text}</div>
                <div className="text-xs text-muted">{hp.hours}</div>
              </div>
              <div className="flex items-center gap-2 wrap">
                <a href={`tel:${hp.phone.replace(/\s+/g, '')}`} className="btn btn-primary btn-sm" style={{ flex: 1 }}>
                  <Phone size={14} /> {hp.phone}
                </a>
                {hp.room_id && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => navigateToRoom(hp.room_id!)}
                    aria-label={t('aiNavigateBtn')}
                  >
                    <Navigation size={14} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Floating Campus AI button */}
      <button type="button" className="fab-ai" onClick={() => setAiOpen(true)}>
        <Bot size={20} />
        <span>{t('aiFabLabel')}</span>
      </button>
      <CampusAssistant
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        gate={gate}
        onNavigateToRoom={navigateToRoom}
        onNavigateToPlaceId={navigateToPlaceId}
        t={t}
      />
    </main>
  );
};
