import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { campusApi } from './api';
import { createTranslator } from './i18n/translations';
import { SmoothLoader } from './components/SmoothLoader';
import { Header } from './components/Header';
import { QrHubModal } from './components/QrHubModal';
import { LanguageView } from './components/LanguageView';
import { RoleSelectView } from './components/RoleSelectView';
import { ParentVisitorView } from './components/ParentVisitorView';
import { Student3DView } from './components/Student3DView';
import { FacultyView } from './components/FacultyView';
import { ManagementView } from './components/ManagementView';
import type { AuthUser, CampusData, GateId, Lang, RoleView } from './types';

function readInitialGate(): GateId {
  if (typeof window === 'undefined') return 'main';
  const params = new URLSearchParams(window.location.search);
  return params.get('gate')?.toLowerCase() === 'back' ? 'back' : 'main';
}

function readInitialLang(): Lang {
  if (typeof window === 'undefined') return 'en';
  const saved = sessionStorage.getItem('campus_lang');
  if (saved === 'en' || saved === 'te' || saved === 'hi') return saved;
  return 'en';
}

export function App() {
  const [gate, setGate] = useState<GateId>(readInitialGate);
  const [lang, setLang] = useState<Lang>(readInitialLang);
  const [view, setView] = useState<RoleView>('language');
  const [darkMode, setDarkMode] = useState(false);
  const [loaderPhase, setLoaderPhase] = useState<'visible' | 'exiting' | 'done'>('visible');
  const [qrOpen, setQrOpen] = useState(false);
  const [campus, setCampus] = useState<CampusData | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Separate isolated role auth sessions
  const [facToken, setFacToken] = useState<string | null>(() => sessionStorage.getItem('campus_fac_token'));
  const [facUser, setFacUser] = useState<AuthUser | null>(() => {
    try { return JSON.parse(sessionStorage.getItem('campus_fac_user') || 'null'); } catch { return null; }
  });
  const [mgmtToken, setMgmtToken] = useState<string | null>(() => sessionStorage.getItem('campus_mgmt_token'));
  const [mgmtUser, setMgmtUser] = useState<AuthUser | null>(() => {
    try { return JSON.parse(sessionStorage.getItem('campus_mgmt_user') || 'null'); } catch { return null; }
  });

  const t = useMemo(() => createTranslator(lang), [lang]);

  // Apply light/dark theme attribute on <html> and broadcast to embedded 2D/3D maps
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', darkMode ? 'dark' : 'light');
    document.querySelectorAll('iframe').forEach(frame => {
      try { frame.contentWindow?.postMessage({ type: 'CAMPUS_THEME_CHANGE', dark: darkMode }, '*'); } catch {}
    });
  }, [darkMode]);

  // Broadcast live language changes to embedded 2D/3D Voice Agents
  useEffect(() => {
    document.querySelectorAll('iframe').forEach(frame => {
      try { frame.contentWindow?.postMessage({ type: 'CAMPUS_LANG_CHANGE', lang }, '*'); } catch {}
    });
  }, [lang]);

  // Smooth loader < 2s
  useEffect(() => {
    const t1 = setTimeout(() => setLoaderPhase('exiting'), 1050);
    const t2 = setTimeout(() => setLoaderPhase('done'), 1480);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);

  // Load verified campus database
  const loadCampus = () => {
    campusApi.getCampus().then(setCampus).catch(() => {});
  };
  useEffect(() => {
    loadCampus();
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(prev => (prev === msg ? null : prev)), 3200);
  };

  const handleSelectGate = (newGate: GateId) => {
    setGate(newGate);
    const url = new URL(window.location.href);
    url.searchParams.set('gate', newGate);
    window.history.replaceState({}, '', url.toString());
    showToast(`${t('startingAt')}: ${newGate === 'back' ? t('backGate') : t('mainGate')}`);
  };

  const handleChangeLang = (newLang: Lang) => {
    setLang(newLang);
    sessionStorage.setItem('campus_lang', newLang);
    if (view === 'language') {
      setView('role_select');
    }
  };

  const handleFacultyLogin = (token: string, user: AuthUser) => {
    setFacToken(token);
    setFacUser(user);
    sessionStorage.setItem('campus_fac_token', token);
    sessionStorage.setItem('campus_fac_user', JSON.stringify(user));
  };

  const handleFacultyLogout = () => {
    setFacToken(null);
    setFacUser(null);
    sessionStorage.removeItem('campus_fac_token');
    sessionStorage.removeItem('campus_fac_user');
  };

  const handleMgmtLogin = (token: string, user: AuthUser) => {
    setMgmtToken(token);
    setMgmtUser(user);
    sessionStorage.setItem('campus_mgmt_token', token);
    sessionStorage.setItem('campus_mgmt_user', JSON.stringify(user));
  };

  const handleMgmtLogout = () => {
    setMgmtToken(null);
    setMgmtUser(null);
    sessionStorage.removeItem('campus_mgmt_token');
    sessionStorage.removeItem('campus_mgmt_user');
  };

  return (
    <div className="app-shell">
      {loaderPhase !== 'done' && (
        <SmoothLoader
          exiting={loaderPhase === 'exiting'}
          label={t('loadingText')}
          gateLabel={`${t('startingAt')}: ${gate === 'back' ? t('backGate') : t('mainGate')}`}
        />
      )}

      <Header
        lang={lang}
        onChangeLang={handleChangeLang}
        gate={gate}
        view={view}
        onNavigate={setView}
        onOpenQr={() => setQrOpen(true)}
        darkMode={darkMode}
        onToggleDark={() => setDarkMode(d => !d)}
        t={t}
      />

      {view === 'language' && (
        <LanguageView
          gate={gate}
          selectedLang={lang}
          onSelectLanguage={handleChangeLang}
          onOpenQr={() => setQrOpen(true)}
          t={t}
        />
      )}

      {view === 'role_select' && (
        <RoleSelectView
          gate={gate}
          onSelectRole={setView}
          onOpenQr={() => setQrOpen(true)}
          t={t}
        />
      )}

      {view === 'parent' && campus && (
        <ParentVisitorView
          campus={campus}
          gate={gate}
          lang={lang}
          t={t}
        />
      )}

      {view === 'parent' && !campus && (
        <main className="page-wrap">
          <div className="card-solid p-6">{t('loading')}</div>
        </main>
      )}

      {view === 'student' && (
        <Student3DView gate={gate} lang={lang} t={t} />
      )}

      {view === 'faculty' && (
        <FacultyView
          token={facToken}
          user={facUser}
          onLogin={handleFacultyLogin}
          onLogout={handleFacultyLogout}
          showToast={showToast}
          t={t}
        />
      )}

      {view === 'management' && (
        <ManagementView
          token={mgmtToken}
          user={mgmtUser}
          onLogin={handleMgmtLogin}
          onLogout={handleMgmtLogout}
          onCampusUpdated={loadCampus}
          showToast={showToast}
          t={t}
        />
      )}

      <QrHubModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        activeGate={gate}
        onSelectGate={handleSelectGate}
        t={t}
      />

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <CheckCircle2 size={16} color="var(--sage)" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

export default App;
