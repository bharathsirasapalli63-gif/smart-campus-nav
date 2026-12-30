import React from 'react';
import type { GateId, Lang } from '../types';

interface Props {
  gate: GateId;
  lang?: Lang;
  toPlaceId?: string | null;
  height?: string;
}

export const Campus2DMap: React.FC<Props> = ({
  gate,
  lang = 'en',
  toPlaceId = null,
  height = 'calc(100vh - 96px)',
}) => {
  const fromId = gate === 'back' ? 'back_gate' : 'auto_stand';
  const params = new URLSearchParams({ from: fromId, lang });
  if (toPlaceId) params.set('to', toPlaceId);
  const src = `./campus-2d/index.html?${params.toString()}`;

  return (
    <div
      className="embed-map-shell"
      style={{ height, minHeight: 620, background: 'var(--map-bg)' }}
    >
      <iframe
        key={src}
        src={src}
        title="VIIT Duvvada 2D Campus Navigation Map"
        className="embed-map-iframe"
        allow="microphone"
        allowFullScreen
      />
    </div>
  );
};
