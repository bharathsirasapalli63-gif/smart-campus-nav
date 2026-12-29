import React, { useEffect, useState } from 'react';
import { Copy, Check, QrCode, X, ExternalLink, MapPin } from 'lucide-react';
import { campusApi } from '../api';
import type { GateId, QrEntryData } from '../types';

interface Props {
  open: boolean;
  onClose: () => void;
  activeGate: GateId;
  onSelectGate: (gate: GateId) => void;
  t: (k: string) => string;
}

export const QrHubModal: React.FC<Props> = ({ open, onClose, activeGate, onSelectGate, t }) => {
  const [qrData, setQrData] = useState<QrEntryData | null>(null);
  const [copiedGate, setCopiedGate] = useState<GateId | null>(null);

  useEffect(() => {
    if (!open) return;
    const base = `${window.location.origin}${window.location.pathname}`.replace(/\/index\.html$/, '').replace(/\/$/, '');
    campusApi.getQrCodes(base).then(setQrData).catch(() => {});
  }, [open]);

  if (!open) return null;

  const copyUrl = async (gate: GateId, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedGate(gate);
      setTimeout(() => setCopiedGate(null), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="qr-hub-title">
      <div className="modal-card" style={{ maxWidth: 680 }} onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <QrCode size={22} color="var(--primary)" />
            <h2 id="qr-hub-title" style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>{t('qrHubTitle')}</h2>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label={t('close')}>
            <X size={18} />
          </button>
        </div>
        <p className="text-sm text-muted mb-4" style={{ marginTop: 0 }}>{t('qrHubSub')}</p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
          {(['main', 'back'] as GateId[]).map(g => {
            const info = qrData?.[g];
            const isActive = activeGate === g;
            return (
              <div
                key={g}
                className="card-solid p-4 flex-col gap-3"
                style={{
                  borderWidth: isActive ? 2 : 1,
                  borderColor: isActive ? 'var(--olive)' : 'var(--border)',
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 font-bold">
                    <MapPin size={16} color={g === 'main' ? 'var(--start-marker)' : 'var(--terracotta)'} />
                    {g === 'main' ? t('mainGate') : t('backGate')}
                  </span>
                  {isActive && <span className="badge badge-approved">{t('active')}</span>}
                </div>

                <div
                  style={{
                    background: '#F7F3E9',
                    borderRadius: 16,
                    padding: 12,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: '1px solid var(--border)',
                    minHeight: 204,
                  }}
                >
                  {info?.qrDataUrl ? (
                    <img src={info.qrDataUrl} alt={`${g} gate QR code`} style={{ width: 180, height: 180, display: 'block' }} />
                  ) : (
                    <span className="text-sm text-muted">{t('loading')}</span>
                  )}
                </div>

                {info?.url && (
                  <code
                    className="text-xs"
                    style={{
                      display: 'block',
                      padding: '8px 10px',
                      borderRadius: 10,
                      background: 'var(--bg)',
                      border: '1px solid var(--border)',
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {info.url}
                  </code>
                )}

                <div className="flex gap-2 wrap">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ flex: 1 }}
                    onClick={() => {
                      onSelectGate(g);
                      onClose();
                    }}
                  >
                    <ExternalLink size={14} />
                    {t('scanToStart')}
                  </button>
                  {info?.url && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => copyUrl(g, info.url)}
                    >
                      {copiedGate === g ? <Check size={14} color="var(--success)" /> : <Copy size={14} />}
                      {copiedGate === g ? t('copied') : t('copyLink')}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
