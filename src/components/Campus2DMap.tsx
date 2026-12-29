import React from 'react';
import type { GateId } from '../types';

interface Props {
  gate: GateId;
  toPlaceId?: string | null;
  height?: string;
}

/**
 * Renders the user's exact uploaded 4-file VIIT Duvvada 2D Campus Map verbatim
 * (/campus-2d/index.html + campus-data.js + app.js + styles.css) with no custom map features added.
 * Passes ?from=auto_stand (Main Gate) or ?from=back_gate (Back Gate) natively supported by app.js.
 */
export const Campus2DMap: React.FC<Props> = ({
  gate,
  toPlaceId = null,
  height = 'calc(100vh - 96px)',
}) => {
  const fromId = gate === 'back' ? 'back_gate' : 'auto_stand';
  const params = new URLSearchParams({ from: fromId });
  if (toPlaceId) params.set('to', toPlaceId);
  const src = `/campus-2d/index.html?${params.toString()}`;

  return (
    <div
      className="embed-3d-shell"
      style={{ height, minHeight: 620, background: '#eef2f5' }}
    >
      <iframe
        key={src}
        src={src}
        title="VIIT Duvvada 2D Campus Navigation Map"
        className="embed-3d-iframe"
        allowFullScreen
      />
    </div>
  );
};
