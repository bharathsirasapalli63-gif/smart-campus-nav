import React, { useRef, useState } from 'react';
import { Bot } from 'lucide-react';
import { CampusAssistant } from './CampusAssistant';
import type { GateId, Lang } from '../types';

interface Props {
  gate?: GateId;
  lang?: Lang;
  t: (k: string) => string;
}

export const Student3DView: React.FC<Props> = ({ gate = 'main', lang = 'en', t }) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [aiOpen, setAiOpen] = useState(false);

  const navigate3D = (target: string) => {
    try {
      iframeRef.current?.contentWindow?.postMessage(
        { type: 'CAMPUS_NAVIGATE_TO', target },
        '*'
      );
    } catch {}
  };

  return (
    <main className="page-wrap-wide" style={{ paddingTop: 12, paddingBottom: 12 }}>
      <div className="embed-map-shell" style={{ height: 'calc(100vh - 96px)', minHeight: 640, background: 'var(--map-bg)' }}>
        <iframe
          ref={iframeRef}
          src={`./campus-3d/index.html?lang=${encodeURIComponent(lang)}`}
          title="VIIT Duvvada 3D Campus Map"
          className="embed-map-iframe"
          allow="microphone"
          allowFullScreen
        />
      </div>

      {/* Floating Campus AI Assistant button (same experience as Parent portal!) */}
      <button type="button" className="fab-ai" onClick={() => setAiOpen(true)}>
        <Bot size={20} />
        <span>{t('aiFabLabel')}</span>
      </button>
      <CampusAssistant
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        gate={gate}
        onNavigateToRoom={navigate3D}
        onNavigateToPlaceId={(_, labelOrTarget) => {
          if (labelOrTarget) navigate3D(labelOrTarget);
        }}
        onNavigate3DTarget={navigate3D}
        t={t}
      />
    </main>
  );
};
