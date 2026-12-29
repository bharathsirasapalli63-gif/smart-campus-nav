import React from 'react';
import type { GateId } from '../types';

interface Props {
  gate?: GateId;
  t: (k: string) => string;
}

export const Student3DView: React.FC<Props> = () => {
  return (
    <main className="page-wrap-wide" style={{ paddingTop: 12, paddingBottom: 12 }}>
      <div className="embed-map-shell" style={{ height: 'calc(100vh - 96px)', minHeight: 640, background: 'var(--map-bg)' }}>
        <iframe
          src="./campus-3d/index.html"
          title="VIIT Duvvada 3D Campus Map"
          className="embed-map-iframe"
          allowFullScreen
        />
      </div>
    </main>
  );
};
