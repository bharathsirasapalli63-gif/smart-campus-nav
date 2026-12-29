import React from 'react';
import { Users, GraduationCap, BookOpen, ShieldCheck, MapPin, ArrowRight, QrCode } from 'lucide-react';
import { TiltCard } from './TiltCard';
import type { GateId, RoleView } from '../types';

interface Props {
  gate: GateId;
  onSelectRole: (role: RoleView) => void;
  onOpenQr: () => void;
  t: (k: string) => string;
}

export const RoleSelectView: React.FC<Props> = ({ gate, onSelectRole, onOpenQr, t }) => {
  const roles = [
    {
      id: 'parent' as RoleView,
      title: t('roleParentTitle'),
      desc: t('roleParentDesc'),
      accent: 'var(--parent)',
      badge: '2D Map',
      icon: Users,
    },
    {
      id: 'student' as RoleView,
      title: t('roleStudentTitle'),
      desc: t('roleStudentDesc'),
      accent: 'var(--student)',
      badge: '3D Map',
      icon: GraduationCap,
    },
    {
      id: 'faculty' as RoleView,
      title: t('roleFacultyTitle'),
      desc: t('roleFacultyDesc'),
      accent: 'var(--faculty)',
      badge: 'Protected · 3D',
      icon: BookOpen,
    },
    {
      id: 'management' as RoleView,
      title: t('roleMgmtTitle'),
      desc: t('roleMgmtDesc'),
      accent: 'var(--management)',
      badge: 'Admin Portal',
      icon: ShieldCheck,
    },
  ];

  return (
    <main className="page-wrap" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', minHeight: 'calc(100vh - 80px)' }}>
      <div style={{ maxWidth: 1020, width: '100%', margin: '0 auto' }}>
        <div className="flex items-center justify-between wrap gap-3 mb-4">
          <div className="chip chip-maroon" style={{ padding: '8px 14px', fontSize: 13 }}>
            <MapPin size={15} color={gate === 'main' ? 'var(--route-green)' : 'var(--route-blue)'} />
            <span>{t('startingAt')}: <strong>{gate === 'back' ? t('backGate') : t('mainGate')}</strong></span>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenQr}>
            <QrCode size={15} />
            <span>{t('switchGate')}</span>
          </button>
        </div>

        <div style={{ marginBottom: 28 }}>
          <h1 className="hero-heading">{t('rolePageTitle')}</h1>
          <p className="hero-sub">{t('rolePageSub')}</p>
        </div>

        <div className="role-bento-grid">
          {roles.map((role, idx) => {
            const Icon = role.icon;
            return (
              <TiltCard
                key={role.id}
                index={idx}
                role="button"
                tabIndex={0}
                onClick={() => onSelectRole(role.id)}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectRole(role.id);
                  }
                }}
                style={{
                  padding: '28px 26px',
                  minHeight: 196,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <div
                      style={{
                        width: 54,
                        height: 54,
                        borderRadius: 16,
                        background: 'var(--maroon)',
                        color: '#FFFDF8',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        boxShadow: '0 8px 20px rgba(101, 43, 53, 0.24)',
                      }}
                    >
                      <Icon size={26} />
                    </div>
                    <span
                      className="chip"
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        borderColor: 'var(--border)',
                        background: 'var(--bg)',
                        color: role.accent,
                      }}
                    >
                      {role.badge}
                    </span>
                  </div>
                  <h2 style={{ margin: 0, fontSize: 21, fontWeight: 800, color: 'var(--text)', letterSpacing: '-0.015em' }}>
                    {role.title}
                  </h2>
                  <p className="text-sm text-muted mt-2" style={{ marginBottom: 0, lineHeight: 1.55 }}>
                    {role.desc}
                  </p>
                </div>

                <div
                  className="flex items-center justify-between mt-4"
                  style={{
                    color: 'var(--primary)',
                    fontWeight: 700,
                    fontSize: 14,
                    paddingTop: 14,
                    borderTop: '1px solid var(--border)',
                  }}
                >
                  <span>{t('openExperience')}</span>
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
