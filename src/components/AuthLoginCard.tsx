import React, { useState } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck, BookOpen, AlertCircle, CheckCircle2 } from 'lucide-react';
import { campusApi } from '../api';
import type { AuthUser } from '../types';

interface Props {
  role: 'faculty' | 'management';
  onSuccess: (token: string, user: AuthUser) => void;
  t: (k: string) => string;
}

export const AuthLoginCard: React.FC<Props> = ({ role, onSuccess, t }) => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetMode, setResetMode] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  const isMgmt = role === 'management';
  const Icon = isMgmt ? ShieldCheck : BookOpen;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await campusApi.login(identifier, password, role);
      onSuccess(res.token, res.user);
    } catch (err: any) {
      if (err.isStatic || err.message === 'BACKEND_UNAVAILABLE') {
        setError('Protected login & database editing require the Node.js backend (run locally on port 4000 or deploy on Render / Google Cloud).');
      } else if (err.data?.error === 'ACCESS_DENIED_ROLE') {
        setError(t('accessDenied'));
      } else {
        setError(t('invalidCreds'));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim()) return;
    setLoading(true);
    try {
      await campusApi.forgotPassword(identifier.trim());
      setResetSent(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="page-wrap" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 'calc(100vh - 96px)' }}>
      <div className="card-solid p-6" style={{ width: '100%', maxWidth: 460 }}>
        <div className="flex items-center gap-3 mb-4">
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 14,
              background: 'var(--olive)',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon size={24} />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>
              {isMgmt ? t('mgmtLoginTitle') : t('facultyLoginTitle')}
            </h1>
            <p className="text-xs text-muted" style={{ margin: '2px 0 0' }}>
              {isMgmt ? t('mgmtLoginSub') : t('facultyLoginSub')}
            </p>
          </div>
        </div>

        {!resetMode ? (
          <form onSubmit={handleSubmit} className="flex-col gap-3" style={{ display: 'flex' }}>
            {error && (
              <div
                role="alert"
                style={{
                  padding: '10px 14px',
                  borderRadius: 12,
                  background: 'var(--danger-soft)',
                  color: 'var(--danger)',
                  fontSize: 13,
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <AlertCircle size={16} />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label className="label" htmlFor={`${role}-identifier`}>{t('emailLabel')}</label>
              <input
                id={`${role}-identifier`}
                type="text"
                className="input"
                autoComplete="username"
                required
                value={identifier}
                onChange={e => setIdentifier(e.target.value)}
                placeholder={isMgmt ? 'admin@viit.edu.in' : 'ananya.rao@viit.edu.in'}
              />
            </div>

            <div>
              <label className="label" htmlFor={`${role}-password`}>{t('passwordLabel')}</label>
              <div style={{ position: 'relative' }}>
                <input
                  id={`${role}-password`}
                  type={showPass ? 'text' : 'password'}
                  className="input"
                  style={{ paddingRight: 48 }}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(s => !s)}
                  aria-label={showPass ? t('hidePass') : t('showPass')}
                  style={{
                    position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)',
                    width: 36, height: 36, borderRadius: 10, border: 'none', background: 'transparent',
                    cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--muted)',
                  }}
                >
                  {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button type="submit" className="btn btn-primary w-full mt-2" disabled={loading}>
              <Lock size={16} />
              <span>{loading ? t('loading') : t('signIn')}</span>
            </button>

            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ alignSelf: 'center' }}
              onClick={() => { setResetMode(true); setResetSent(false); }}
            >
              {t('forgotPass')}
            </button>
          </form>
        ) : (
          <form onSubmit={handleForgot} className="flex-col gap-3" style={{ display: 'flex' }}>
            {resetSent ? (
              <div style={{ padding: 14, borderRadius: 12, background: 'var(--success-soft)', color: 'var(--olive-dark)', fontSize: 13.5, display: 'flex', alignItems: 'center', gap: 8 }}>
                <CheckCircle2 size={18} />
                <span>{t('resetSent')}</span>
              </div>
            ) : (
              <>
                <div>
                  <label className="label">{t('emailLabel')}</label>
                  <input type="text" className="input" required value={identifier} onChange={e => setIdentifier(e.target.value)} />
                </div>
                <button type="submit" className="btn btn-primary w-full" disabled={loading}>{t('submit')}</button>
              </>
            )}
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setResetMode(false)}>{t('back')}</button>
          </form>
        )}

        {/* Helpful local demo credential chip */}
        <div
          style={{
            marginTop: 18,
            padding: 12,
            borderRadius: 14,
            background: 'var(--bg)',
            border: '1px dashed var(--border-strong)',
            fontSize: 12,
          }}
        >
          <div className="font-bold mb-1" style={{ color: 'var(--primary)' }}>{t('demoHintTitle')}</div>
          {isMgmt ? (
            <div className="text-muted"><code>admin@viit.edu.in</code> / <code>Admin@123</code></div>
          ) : (
            <div className="text-muted"><code>ananya.rao@viit.edu.in</code> / <code>Faculty@123</code></div>
          )}
          <button
            type="button"
            className="btn btn-secondary btn-sm mt-2"
            style={{ minHeight: 32, fontSize: 12 }}
            onClick={() => {
              setIdentifier(isMgmt ? 'admin@viit.edu.in' : 'ananya.rao@viit.edu.in');
              setPassword(isMgmt ? 'Admin@123' : 'Faculty@123');
              setError(null);
            }}
          >
            Autofill Demo
          </button>
        </div>
      </div>
    </main>
  );
};
