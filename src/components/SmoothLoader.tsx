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
        <rect x="16" y="72" width="44" height="34" rx="8" fill="var(--sand)" stroke="var(--outline)" strokeWidth="1.5" />
        <text x="38" y="93" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--brown-text)">GATE</text>
        <rect x="172" y="24" width="52" height="62" rx="10" fill="var(--white)" stroke="var(--outline)" strokeWidth="1.5" />
        <rect x="182" y="36" width="12" height="12" rx="3" fill="var(--sage-light)" />
        <rect x="202" y="36" width="12" height="12" rx="3" fill="var(--sage-light)" />
        <rect x="182" y="56" width="12" height="12" rx="3" fill="var(--sage-light)" />
        <rect x="202" y="56" width="12" height="12" rx="3" fill="var(--sage-light)" />
        <path
          d="M 60 88 C 110 88, 120 48, 170 48"
          fill="none"
          stroke="var(--ivory)"
          strokeWidth="8"
          strokeLinecap="round"
        />
        <path
          d="M 60 88 C 110 88, 120 48, 170 48"
          fill="none"
          stroke="var(--terracotta)"
          strokeWidth="4.5"
          strokeLinecap="round"
          className="loader-route"
        />
        <circle cx="60" cy="88" r="6" fill="var(--olive-dark)" stroke="#FFFFFF" strokeWidth="2" />
        <g className="loader-pin" transform="translate(170, 26)">
          <circle cx="0" cy="0" r="13" fill="var(--terracotta)" />
          <circle cx="0" cy="0" r="4.5" fill="#FFFFFF" />
        </g>
      </svg>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, color: 'var(--olive-dark)', fontSize: 16 }}>
        <MapPin size={18} />
        <span>{gateLabel}</span>
      </div>
      <p className="text-sm text-muted" style={{ margin: 0 }}>{label}</p>
    </div>
  );
};
