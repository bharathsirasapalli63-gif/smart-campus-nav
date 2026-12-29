import React from 'react';
import type { GateId } from '../types';

interface Props {
  gate?: GateId;
  t: (k: string) => string;
}

/**
 * Renders the user's exact uploaded VIIT Duvvada 3D Campus Map file verbatim (/campus-3d/index.html)
 * with no extra or modified 3D map features overlaid.
 */
export const Student3DView: React.FC<Props> = () => {
  return (
    <main className="page-wrap-wide" style={{ paddingTop: 12, paddingBottom: 12 }}>
      <div className="embed-3d-shell" style={{ height: 'calc(100vh - 96px)', minHeight: 640 }}>
        <iframe
          src="/campus-3d/index.html"
          title="VIIT Duvvada 3D Campus Map"
          className="embed-3d-iframe"
          allowFullScreen
        />
      </div>
    </main>
  );
};
