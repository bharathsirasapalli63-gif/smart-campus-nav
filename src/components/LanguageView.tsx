import React from 'react';
import { Globe, MapPin, ArrowRight, QrCode } from 'lucide-react';
import { SUPPORTED_LANGUAGES } from '../i18n/translations';
import { TiltCard } from './TiltCard';
import type { GateId, Lang } from '../types';

interface Props {
  gate: GateId;
  selectedLang: Lang;
  onSelectLanguage: (lang: Lang) => void;
  onOpenQr: () => void;
  t: (k: string) => string;
}

export const LanguageView: React.FC<Props> = ({ gate, selectedLang, onSelectLanguage, onOpenQr, t }) => {
  return (
    <main className="page-wrap" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', minHeight: 'calc(100vh - 80px)' }}>
      <div style={{ maxWidth: 920, width: '100%', margin: '0 auto' }}>
        <div className="flex items-center justify-between wrap gap-3 mb-4">
          <div className="chip chip-sage">
            <MapPin size={14} color={gate === 'main' ? 'var(--start-marker)' : 'var(--terracotta)'} />
            <span>{t('startingAt')}: <strong>{gate === 'back' ? t('backGate') : t('mainGate')}</strong></span>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenQr}>
            <QrCode size={15} />
            <span>{t('switchGate')}</span>
          </button>
        </div>

        <div className="mb-4" style={{ marginBottom: 28 }}>
          <div className="flex items-center gap-2 mb-2" style={{ color: 'var(--olive-dark)', fontWeight: 700, fontSize: 13 }}>
            <Globe size={18} />
            <span>VIIT Duvvada · 360° Smart Campus</span>
          </div>
          <h1 className="hero-heading">{t('langTitle')}</h1>
          <p className="hero-sub">{t('langSub')}</p>
        </div>

        <div className="lang-grid">
          {SUPPORTED_LANGUAGES.map((langOpt, idx) => {
            const isSelected = langOpt.code === selectedLang;
            return (
              <TiltCard
                key={langOpt.code}
                index={idx}
                role="button"
                tabIndex={0}
                onClick={() => onSelectLanguage(langOpt.code)}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectLanguage(langOpt.code);
                  }
                }}
                style={{
                  padding: '28px 24px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  minHeight: 196,
                  borderWidth: isSelected ? 2 : 1,
                  borderColor: isSelected ? 'var(--olive)' : 'var(--border)',
                  background: isSelected ? 'var(--sage-light)' : 'var(--ui-surface)',
                }}
              >
                <div>
                  <span
                    className="chip"
                    style={{
                      fontSize: 11,
                      textTransform: 'uppercase',
                      letterSpacing: '0.06em',
                      marginBottom: 14,
                      background: 'var(--ui-surface-alt)',
                    }}
                  >
                    {langOpt.code.toUpperCase()} · {langOpt.englishName}
                  </span>
                  <div style={{ fontSize: 30, fontWeight: 800, color: 'var(--text)', lineHeight: 1.2 }}>
                    {langOpt.nativeName}
                  </div>
                  <p className="text-sm text-muted mt-2" style={{ marginBottom: 0 }}>{langOpt.greeting}</p>
                </div>

                <div className="flex items-center justify-between mt-4" style={{ color: 'var(--olive-dark)', fontWeight: 700, fontSize: 14 }}>
                  <span>{langOpt.hint}</span>
                  <ArrowRight size={18} />
                </div>
              </TiltCard>
            );
          })}
        </div>
      </div>
    </main>
  );
};
