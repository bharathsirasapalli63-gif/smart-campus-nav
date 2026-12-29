import React, { useState } from 'react';
import { Globe, MapPin, Moon, QrCode, Sun, ArrowLeft } from 'lucide-react';
import { SUPPORTED_LANGUAGES } from '../i18n/translations';
import type { GateId, Lang, RoleView } from '../types';

interface Props {
  lang: Lang;
  onChangeLang: (lang: Lang) => void;
  gate: GateId;
  view: RoleView;
  onNavigate: (view: RoleView) => void;
  onOpenQr: () => void;
  darkMode: boolean;
  onToggleDark: () => void;
  t: (k: string) => string;
}

export const Header: React.FC<Props> = ({
  lang,
  onChangeLang,
  gate,
  view,
  onNavigate,
  onOpenQr,
  darkMode,
  onToggleDark,
  t,
}) => {
  const [langOpen, setLangOpen] = useState(false);
  const currentLangObj = SUPPORTED_LANGUAGES.find(l => l.code === lang) || SUPPORTED_LANGUAGES[0];

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <div className="flex items-center gap-2">
          {view !== 'language' && view !== 'role_select' && (
            <button
              type="button"
              className="nav-pill-btn"
              onClick={() => onNavigate('role_select')}
              aria-label={t('back')}
              style={{ padding: '0 12px' }}
            >
              <ArrowLeft size={16} />
              <span className="hidden-sm">{t('back')}</span>
            </button>
          )}
          <button
            type="button"
            className="brand-btn"
            onClick={() => onNavigate(view === 'language' ? 'language' : 'role_select')}
          >
            <div className="brand-mark">360°</div>
            <div>
              <span className="brand-title">{t('appName')}</span>
              <span className="brand-sub">{t('appSubtitle')}</span>
            </div>
          </button>
        </div>

        <div className="topbar-actions">
          <button
            type="button"
            className="nav-pill-btn gate-chip-nav"
            onClick={onOpenQr}
            title={t('qrHubTitle')}
          >
            <MapPin size={15} />
            <span>{gate === 'back' ? t('backGate') : t('mainGate')}</span>
            <QrCode size={14} />
          </button>

          <div style={{ position: 'relative' }}>
            <button
              type="button"
              className="nav-pill-btn"
              onClick={() => setLangOpen(o => !o)}
              aria-expanded={langOpen}
              aria-haspopup="menu"
            >
              <Globe size={15} />
              <span>{currentLangObj.nativeName}</span>
            </button>
            {langOpen && (
              <div
                role="menu"
                className="search-dropdown"
                style={{ right: 0, left: 'auto', width: 190, padding: 6 }}
              >
                {SUPPORTED_LANGUAGES.map(opt => (
                  <button
                    key={opt.code}
                    role="menuitem"
                    type="button"
                    className="btn btn-ghost w-full"
                    style={{
                      justifyContent: 'space-between',
                      minHeight: 42,
                      padding: '0 12px',
                      background: opt.code === lang ? 'var(--maroon-soft)' : undefined,
                      color: 'var(--text)',
                    }}
                    onClick={() => {
                      onChangeLang(opt.code);
                      setLangOpen(false);
                    }}
                  >
                    <span className="font-semibold">{opt.nativeName}</span>
                    <span className="text-xs text-muted">{opt.englishName}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            className="nav-pill-btn"
            onClick={onToggleDark}
            aria-label={darkMode ? t('lightMode') : t('darkMode')}
          >
            {darkMode ? <Sun size={15} /> : <Moon size={15} />}
          </button>
        </div>
      </div>
    </header>
  );
};
