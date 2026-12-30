import React from 'react';
import type { GateId, Lang } from '../types';

interface Props {
  gate?: GateId;
  lang?: Lang;
  t: (k: string) => string;
}

export const Student3DView: React.FC<Props> = ({ lang = 'en' }) => {
  return (
    <main className="page-wrap-wide" style={{ paddingTop: 12, paddingBottom: 12 }}>
      <div className="embed-map-shell" style={{ height: 'calc(100vh - 96px)', minHeight: 640, background: 'var(--map-bg)' }}>
        <iframe
          src={`./campus-3d/index.html?lang=${encodeURIComponent(lang)}`}
          title="VIIT Duvvada 3D Campus Map"
          className="embed-map-iframe"
          allow="microphone"
          allowFullScreen
        />
      </div>
    </main>
  );
};
