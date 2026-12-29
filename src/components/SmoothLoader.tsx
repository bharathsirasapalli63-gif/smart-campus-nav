import React from 'react';
import { MapPin } from 'lucide-react';

interface Props {
  exiting: boolean;
  label: string;
  gateLabel: string;
}

export const SmoothLoader: React.FC<Props> = ({ exiting, label, gateLabel }) => {
  return (
    <div className={`loader-screen ${exiting ? 'exiting' : ''}`} role="status" aria-live="polite">
      <svg width="240" height="120" viewBox="0 0 240 120" aria-hidden="true">
        <rect x="16" y="72" width="44" height="34" rx="8" fill="var(--beige-strong)" stroke="var(--border-strong)" strokeWidth="1.5" />
        <text x="38" y="93" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--maroon)">GATE</text>
        <rect x="172" y="24" width="52" height="62" rx="10" fill="var(--maroon)" />
        <rect x="182" y="36" width="12" height="12" rx="3" fill="var(--beige)" opacity="0.85" />
        <rect x="202" y="36" width="12" height="12" rx="3" fill="var(--beige)" opacity="0.85" />
        <rect x="182" y="56" width="12" height="12" rx="3" fill="var(--beige)" opacity="0.85" />
        <rect x="202" y="56" width="12" height="12" rx="3" fill="var(--beige)" opacity="0.85" />
        <path
          d="M 60 88 C 110 88, 120 48, 170 48"
          fill="none"
          stroke="var(--route-green)"
          strokeWidth="4.5"
          strokeLinecap="round"
          className="loader-route"
        />
        <circle cx="60" cy="88" r="6" fill="var(--route-blue)" stroke="#FFFDF8" strokeWidth="2" />
        <g className="loader-pin" transform="translate(170, 26)">
          <circle cx="0" cy="0" r="14" fill="var(--route-green)" />
          <circle cx="0" cy="0" r="5" fill="#FFFDF8" />
        </g>
      </svg>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, color: 'var(--maroon)', fontSize: 16 }}>
        <MapPin size={18} />
        <span>{gateLabel}</span>
      </div>
      <p className="text-sm text-muted" style={{ margin: 0 }}>{label}</p>
    </div>
  );
};
