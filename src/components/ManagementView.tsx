import React, { useEffect, useState } from 'react';
import {
  Building2, DoorOpen, AlertTriangle, ClipboardList, Users, Map as MapIcon,
  Route, ShieldCheck, LogOut, LayoutDashboard, Plus, Trash2, Check, X, HelpCircle, Box, Layers, Hash,
} from 'lucide-react';
import { apiFetch } from '../api';
import { persistActiveSections } from '../data/sectionsCatalog';
import { AuthLoginCard } from './AuthLoginCard';
import type { AuditLog, AuthUser, Building, CampusRequest, CampusSection, Department, Floor, NavEdge, Room } from '../types';

interface Props {
  token: string | null;
  user: AuthUser | null;
  onLogin: (token: string, user: AuthUser) => void;
  onLogout: () => void;
  onCampusUpdated: () => void;
  showToast: (msg: string) => void;
  t: (k: string) => string;
}

type MgmtSection = 'overview' | 'map' | 'paths' | 'requests' | 'staff';
type MapViewTab = 'both' | '2d' | '3d' | 'sections' | 'data';

export const ManagementView: React.FC<Props> = ({ token, user, onLogin, onLogout, onCampusUpdated, showToast, t }) => {
  const [section, setSection] = useState<MgmtSection>('overview');
  const [mapTab, setMapTab] = useState<MapViewTab>('both');
  const [stats, setStats] = useState({ buildings: 0, rooms: 0, pathReports: 0, pendingRequests: 0 });
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [floors, setFloors] = useState<Floor[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [sections, setSections] = useState<CampusSection[]>([]);
  const [paths, setPaths] = useState<NavEdge[]>([]);
  const [requests, setRequests] = useState<CampusRequest[]>([]);
  const [staff, setStaff] = useState<AuthUser[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [filterText, setFilterText] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<{ id: string; label: string } | null>(null);
  const [commentByReq, setCommentByReq] = useState<Record<string, string>>({});
  const [editingRoomBySec, setEditingRoomBySec] = useState<Record<string, string>>({});

  // Quick Add Forms
  const [newBldg, setNewBldg] = useState({ code: '', name: '', subtitle: '', totalFloors: 2 });
  const [newRoom, setNewRoom] = useState({ building_id: '', floor_id: '', room_code: '', name: '', room_type: 'classroom', side_hint: 'ahead' });
  const [newSec, setNewSec] = useState({
    department_code: 'ECE',
    section_number: '',
    year_label: '2nd Year',
    room_code: '',
    building_name: 'VIIT Main Block',
    floor_label: '1st Floor',
    map2d_place_id: 'main_block',
  });
  const [newStaff, setNewStaff] = useState({ full_name: '', email: '', password: '', designation: 'Assistant Professor', department_id: 'dept-cse', role: 'faculty' });

  const loadAll = async (activeToken: string) => {
    try {
      const [st, mp, pt, rq, sf, sc] = await Promise.all([
        apiFetch<any>('/api/management/stats', {}, activeToken),
        apiFetch<any>('/api/management/map', {}, activeToken),
        apiFetch<any>('/api/management/paths', {}, activeToken),
        apiFetch<any>('/api/management/requests', {}, activeToken),
        apiFetch<any>('/api/management/staff', {}, activeToken),
        apiFetch<any>('/api/management/sections', {}, activeToken).catch(() => ({ sections: [] })),
      ]);
      setStats(st);
      setBuildings(mp.buildings || []);
      setFloors(mp.floors || []);
      setDepartments(mp.departments || []);
      setRooms(mp.rooms || []);
      setSections(sc.sections || []);
      if (Array.isArray(sc.sections) && sc.sections.length > 0) {
        persistActiveSections(sc.sections);
      }
      setPaths(pt.paths || []);
      setRequests(rq.requests || []);
      setStaff(sf.staff || []);
      setAuditLogs(sf.auditLogs || []);
      if (mp.buildings?.length && !newRoom.building_id) {
        const firstB = mp.buildings[0];
        const firstF = (mp.floors || []).find((f: Floor) => f.building_id === firstB.id);
        setNewRoom(prev => ({ ...prev, building_id: firstB.id, floor_id: firstF?.id || '' }));
      }
    } catch {
      onLogout();
    }
  };

  useEffect(() => {
    if (token && user?.role === 'management') {
      loadAll(token);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, user?.id]);

  if (!token || !user || user.role !== 'management') {
    return <AuthLoginCard role="management" onSuccess={onLogin} t={t} />;
  }

  const refresh = async () => {
    await loadAll(token);
    onCampusUpdated();
  };

  const handleAddBuilding = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/management/buildings', { method: 'POST', body: JSON.stringify(newBldg) }, token);
      setNewBldg({ code: '', name: '', subtitle: '', totalFloors: 2 });
      showToast('Building added.');
      refresh();
    } catch (err: any) { showToast(err.message); }
  };

  const handleAddRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/management/rooms', { method: 'POST', body: JSON.stringify(newRoom) }, token);
      setNewRoom(prev => ({ ...prev, room_code: '', name: '' }));
      showToast('Room added to centralized database.');
      refresh();
    } catch (err: any) { showToast(err.message); }
  };

  const handleDeleteRoom = async () => {
    if (!confirmDelete) return;
    try {
      await apiFetch(`/api/management/rooms/${confirmDelete.id}`, { method: 'DELETE' }, token);
      setConfirmDelete(null);
      showToast('Room removed.');
      refresh();
    } catch (err: any) { showToast(err.message); }
  };

  const handleAddSection = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        ...newSec,
        section_label: `${newSec.department_code.trim().toUpperCase()} ${newSec.section_number.trim()}`,
      };
      await apiFetch('/api/management/sections', { method: 'POST', body: JSON.stringify(payload) }, token);
      setNewSec(prev => ({ ...prev, section_number: '', room_code: '' }));
      showToast('Section → Room assignment added & synced to all maps.');
      refresh();
    } catch (err: any) { showToast(err.message); }
  };

  const handleUpdateSectionRoom = async (sec: CampusSection) => {
    const nextRoom = (editingRoomBySec[sec.id] ?? sec.room_code).trim().toUpperCase();
    if (!nextRoom || nextRoom === sec.room_code) return;
    try {
      await apiFetch(`/api/management/sections/${sec.id}`, {
        method: 'PUT',
        body: JSON.stringify({ room_code: nextRoom, map3d_target: nextRoom }),
      }, token);
      showToast(`${sec.section_label} updated to Room ${nextRoom}.`);
      setEditingRoomBySec(prev => {
        const next = { ...prev };
        delete next[sec.id];
        return next;
      });
      refresh();
    } catch (err: any) { showToast(err.message); }
  };

  const handleDeleteSection = async (sec: CampusSection) => {
    try {
      await apiFetch(`/api/management/sections/${sec.id}`, { method: 'DELETE' }, token);
      showToast(`Removed ${sec.section_label}.`);
      refresh();
    } catch (err: any) { showToast(err.message); }
  };

  const updatePathStatus = async (p: NavEdge, status: NavEdge['status'], accessible?: boolean) => {
    try {
      await apiFetch(`/api/management/paths/${p.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status, accessible: accessible ?? Boolean(p.accessible), status_note: status === 'available' ? '' : 'Updated by Management' }),
      }, token);
      showToast('Pathway status updated.');
      refresh();
    } catch (err: any) { showToast(err.message); }
  };

  const reviewRequest = async (id: string, status: CampusRequest['status']) => {
    try {
      await apiFetch(`/api/management/requests/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ status, admin_comment: commentByReq[id] || '' }),
      }, token);
      showToast(`Request marked ${status}.`);
      refresh();
    } catch (err: any) { showToast(err.message); }
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/management/staff', { method: 'POST', body: JSON.stringify(newStaff) }, token);
      setNewStaff({ full_name: '', email: '', password: '', designation: 'Assistant Professor', department_id: 'dept-cse', role: 'faculty' });
      showToast('Account created.');
      refresh();
    } catch (err: any) { showToast(err.message); }
  };

  const toggleStaffActive = async (member: AuthUser) => {
    try {
      await apiFetch(`/api/management/staff/${member.id}`, {
        method: 'PUT',
        body: JSON.stringify({ is_active: member.is_active ? 0 : 1 }),
      }, token);
      showToast(member.is_active ? 'Account deactivated.' : 'Account reactivated.');
      refresh();
    } catch (err: any) { showToast(err.message); }
  };

  const filteredRooms = rooms.filter(r =>
    `${r.room_code} ${r.name} ${r.building_name}`.toLowerCase().includes(filterText.toLowerCase())
  );
  const filteredSections = sections.filter(s =>
    `${s.section_label} ${s.department_code} ${s.room_code} ${s.building_name}`.toLowerCase().includes(filterText.toLowerCase())
  );
  const filteredPaths = paths.filter(p =>
    `${p.label} ${p.from_label} ${p.to_label} ${p.status}`.toLowerCase().includes(filterText.toLowerCase())
  );

  const openMapView = (tab: MapViewTab) => {
    setSection('map');
    setMapTab(tab);
    setFilterText('');
  };

  return (
    <main className="page-wrap-wide mgmt-mode">
      {/* Header strip */}
      <div className="card-solid p-5 mb-4 flex items-center justify-between wrap gap-3">
        <div>
          <div className="flex items-center gap-2 wrap">
            <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, letterSpacing: '-0.02em' }}>{t('mgmtTitle')}</h1>
            <span className="badge" style={{ background: 'var(--olive)', color: '#FFFFFF' }}>
              <ShieldCheck size={12} /> {t('mgmtAdminBadge')}
            </span>
            {token.startsWith('demo-') && <span className="badge badge-pending">Static Demo Preview (browser session)</span>}
          </div>
          <p className="text-sm text-muted" style={{ margin: '2px 0 0' }}>{t('mgmtSubtitle')} · {user.full_name}</p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onLogout}>
          <LogOut size={15} /> {t('logout')}
        </button>
      </div>

      <div className="mgmt-layout">
        {/* Sidebar: Overview + strictly 4 primary management sections */}
        <nav className="card-solid mgmt-sidebar" aria-label="Management navigation">
          <button type="button" className={`mgmt-nav-item ${section === 'overview' ? 'active' : ''}`} onClick={() => setSection('overview')}>
            <LayoutDashboard size={17} /> {t('mgmtNavOverview')}
          </button>
          <button type="button" className={`mgmt-nav-item ${section === 'map' ? 'active' : ''}`} onClick={() => openMapView('both')}>
            <MapIcon size={17} /> {t('mgmtNavMap')}
          </button>
          <button type="button" className={`mgmt-nav-item ${section === 'paths' ? 'active' : ''}`} onClick={() => { setSection('paths'); setFilterText(''); }}>
            <Route size={17} /> {t('mgmtNavPaths')}
          </button>
          <button type="button" className={`mgmt-nav-item ${section === 'requests' ? 'active' : ''}`} onClick={() => setSection('requests')}>
            <ClipboardList size={17} /> {t('mgmtNavRequests')}
            {stats.pendingRequests > 0 && <span className="badge badge-pending" style={{ marginLeft: 'auto' }}>{stats.pendingRequests}</span>}
          </button>
          <button type="button" className={`mgmt-nav-item ${section === 'staff' ? 'active' : ''}`} onClick={() => setSection('staff')}>
            <Users size={17} /> {t('mgmtNavStaff')}
          </button>
        </nav>

        <div className="flex-col gap-4" style={{ display: 'flex' }}>
          {/* OVERVIEW DASHBOARD: 2x2 dynamic stats + 2D/3D Maps column + 4 quick actions */}
          {section === 'overview' && (
            <>
              <div className="stats-grid-2x2">
                {[
                  { label: t('statBuildings'), val: stats.buildings, icon: Building2, color: 'var(--olive-dark)' },
                  { label: t('statRooms'), val: stats.rooms, icon: DoorOpen, color: 'var(--olive)' },
                  { label: t('statPathReports'), val: stats.pathReports, icon: AlertTriangle, color: 'var(--terracotta)' },
                  { label: t('statPendingReqs'), val: stats.pendingRequests, icon: ClipboardList, color: 'var(--brown-text)' },
                ].map(st => {
                  const Icon = st.icon;
                  return (
                    <div key={st.label} className="card-solid p-5 flex items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-semibold text-muted">{st.label}</div>
                        <div style={{ fontSize: 34, fontWeight: 800, lineHeight: 1.15, marginTop: 4, color: 'var(--text)' }}>{st.val}</div>
                      </div>
                      <div style={{ width: 52, height: 52, borderRadius: 14, background: 'var(--sage-light)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: st.color }}>
                        <Icon size={24} />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Dedicated 2D & 3D Maps column in Overview */}
              <div className="card-solid p-5">
                <div className="flex items-center justify-between wrap gap-2 mb-3">
                  <div>
                    <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>Campus Maps (2D &amp; 3D)</h2>
                    <p className="text-xs text-muted" style={{ margin: '2px 0 0' }}>
                      Inspect both synchronized Natural Campus maps directly inside Management.
                    </p>
                  </div>
                  <div className="flex wrap gap-2">
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => openMapView('2d')}>
                      <MapIcon size={14} /> Open 2D Map
                    </button>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => openMapView('3d')}>
                      <Box size={14} /> Open 3D Map
                    </button>
                  </div>
                </div>

                <div className="dual-map-grid">
                  <div style={{ borderRadius: 14, border: '1px solid var(--border)', overflow: 'hidden', background: 'var(--map-bg)' }}>
                    <div className="flex items-center justify-between" style={{ padding: '8px 12px', background: 'var(--ui-surface-alt)', borderBottom: '1px solid var(--border)' }}>
                      <span className="text-xs font-bold flex items-center gap-2"><MapIcon size={14} color="var(--olive-dark)" /> 2D Campus Map</span>
                      <button type="button" className="btn btn-ghost btn-sm" style={{ minHeight: 28, padding: '0 8px', fontSize: 11.5 }} onClick={() => openMapView('2d')}>Expand</button>
                    </div>
                    <iframe
                      src="./campus-2d/index.html?from=auto_stand"
                      title="Management 2D Campus Map"
                      allow="microphone"
                      style={{ width: '100%', height: 320, border: 'none', display: 'block' }}
                    />
                  </div>
                  <div style={{ borderRadius: 14, border: '1px solid var(--border)', overflow: 'hidden', background: 'var(--map-bg)' }}>
                    <div className="flex items-center justify-between" style={{ padding: '8px 12px', background: 'var(--ui-surface-alt)', borderBottom: '1px solid var(--border)' }}>
                      <span className="text-xs font-bold flex items-center gap-2"><Box size={14} color="var(--terracotta)" /> 3D Campus Map</span>
                      <button type="button" className="btn btn-ghost btn-sm" style={{ minHeight: 28, padding: '0 8px', fontSize: 11.5 }} onClick={() => openMapView('3d')}>Expand</button>
                    </div>
                    <iframe
                      src="./campus-3d/index.html"
                      title="Management 3D Campus Map"
                      allow="microphone"
                      style={{ width: '100%', height: 320, border: 'none', display: 'block' }}
                    />
                  </div>
                </div>
              </div>

              <div>
                <h2 style={{ margin: '6px 0 12px', fontSize: 17, fontWeight: 800 }}>{t('quickActionsTitle')}</h2>
                <div className="stats-grid-2x2">
                  {[
                    { title: t('qaEditMap'), desc: t('qaEditMapDesc'), target: 'map' as MgmtSection, icon: MapIcon },
                    { title: t('qaUpdatePaths'), desc: t('qaUpdatePathsDesc'), target: 'paths' as MgmtSection, icon: Route },
                    { title: t('qaReviewReqs'), desc: t('qaReviewReqsDesc'), target: 'requests' as MgmtSection, icon: ClipboardList },
                    { title: t('qaManageStaff'), desc: t('qaManageStaffDesc'), target: 'staff' as MgmtSection, icon: Users },
                  ].map(qa => {
                    const Icon = qa.icon;
                    return (
                      <button
                        key={qa.title}
                        type="button"
                        className="card-solid p-5"
                        style={{ textAlign: 'left', cursor: 'pointer', display: 'flex', gap: 14, alignItems: 'flex-start' }}
                        onClick={() => qa.target === 'map' ? openMapView('both') : setSection(qa.target)}
                      >
                        <div style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--olive)', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          <Icon size={20} />
                        </div>
                        <div>
                          <div className="font-bold" style={{ fontSize: 15, color: 'var(--text)' }}>{qa.title}</div>
                          <div className="text-xs text-muted mt-1">{qa.desc}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* SECTION 1: Campus Map Management (with 2D Map, 3D Map, Side-by-Side, and Buildings/Rooms data) */}
          {section === 'map' && (
            <>
              <div className="card-solid p-4 flex items-center justify-between wrap gap-2">
                <div className="flex items-center gap-2 wrap">
                  <button type="button" className={`btn btn-sm ${mapTab === 'both' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setMapTab('both')}>
                    <Layers size={14} /> 2D &amp; 3D Maps
                  </button>
                  <button type="button" className={`btn btn-sm ${mapTab === '2d' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setMapTab('2d')}>
                    <MapIcon size={14} /> 2D Map
                  </button>
                  <button type="button" className={`btn btn-sm ${mapTab === '3d' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setMapTab('3d')}>
                    <Box size={14} /> 3D Map
                  </button>
                  <button type="button" className={`btn btn-sm ${mapTab === 'sections' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => { setMapTab('sections'); setFilterText(''); }}>
                    <Hash size={14} /> Sections → Rooms ({sections.length})
                  </button>
                  <button type="button" className={`btn btn-sm ${mapTab === 'data' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setMapTab('data')}>
                    <Building2 size={14} /> Buildings &amp; Rooms
                  </button>
                </div>
                <span className="chip chip-sage text-xs">Natural Campus Theme</span>
              </div>

              {mapTab === 'sections' && (
                <>
                  <form onSubmit={handleAddSection} className="card-solid p-5 flex-col gap-3" style={{ display: 'flex' }}>
                    <div>
                      <h2 style={{ margin: 0, fontSize: 16, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Plus size={16} /> Assign Department + Section → Room Number
                      </h2>
                      <p className="text-xs text-muted" style={{ margin: '2px 0 0' }}>
                        Changes sync immediately to Parent 2D Map, Student 3D Map, Faculty 3D Map, Voice Agent, and Campus AI Assistant.
                      </p>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
                      <input
                        className="input"
                        required
                        placeholder="Dept (e.g. ECE, CSE, IT)"
                        value={newSec.department_code}
                        onChange={e => setNewSec(p => ({ ...p, department_code: e.target.value }))}
                      />
                      <input
                        className="input"
                        required
                        placeholder="Section # (e.g. 1, 2, 3)"
                        value={newSec.section_number}
                        onChange={e => setNewSec(p => ({ ...p, section_number: e.target.value }))}
                      />
                      <input
                        className="input"
                        placeholder="Year (e.g. 2nd Year)"
                        value={newSec.year_label}
                        onChange={e => setNewSec(p => ({ ...p, year_label: e.target.value }))}
                      />
                      <input
                        className="input"
                        required
                        placeholder="Room Code (e.g. A-11, SA-12)"
                        value={newSec.room_code}
                        onChange={e => setNewSec(p => ({ ...p, room_code: e.target.value }))}
                      />
                      <select
                        className="select"
                        value={newSec.map2d_place_id}
                        onChange={e => {
                          const pid = e.target.value;
                          const bName = pid === 'new_block' ? 'Sagara Block' : pid === 'dharithri' ? 'VIIT Darithri Block' : 'VIIT Main Block';
                          setNewSec(p => ({ ...p, map2d_place_id: pid, building_name: bName }));
                        }}
                      >
                        <option value="main_block">VIIT Main Block</option>
                        <option value="new_block">Sagara Block</option>
                        <option value="dharithri">VIIT Darithri Block</option>
                      </select>
                      <select
                        className="select"
                        value={newSec.floor_label}
                        onChange={e => setNewSec(p => ({ ...p, floor_label: e.target.value }))}
                      >
                        <option value="Ground Floor">Ground Floor</option>
                        <option value="1st Floor">1st Floor</option>
                        <option value="2nd Floor">2nd Floor</option>
                        <option value="3rd Floor">3rd Floor</option>
                        <option value="4th Floor">4th Floor</option>
                        <option value="5th Floor">5th Floor</option>
                      </select>
                      <button type="submit" className="btn btn-primary btn-sm">Add Section</button>
                    </div>
                  </form>

                  <div className="card-solid p-5">
                    <div className="flex items-center justify-between wrap gap-2 mb-3">
                      <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>Section → Room Directory ({filteredSections.length})</h2>
                      <input className="input" style={{ maxWidth: 260, minHeight: 40 }} placeholder="Search ECE 1, CSE 2, A-11..." value={filterText} onChange={e => setFilterText(e.target.value)} />
                    </div>
                    <div className="table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Section</th>
                            <th>Department</th>
                            <th>Year</th>
                            <th>Room Code</th>
                            <th>Building &amp; Floor</th>
                            <th>Maps</th>
                            <th>{t('actions')}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredSections.map(sc => {
                            const draftRoom = editingRoomBySec[sc.id] ?? sc.room_code;
                            const isDirty = draftRoom.trim().toUpperCase() !== sc.room_code;
                            return (
                              <tr key={sc.id}>
                                <td className="font-bold">{sc.section_label}</td>
                                <td><span className="chip" style={{ fontSize: 11 }}>{sc.department_code}</span></td>
                                <td className="text-xs">{sc.year_label || '—'}</td>
                                <td>
                                  <div className="flex items-center gap-2">
                                    <input
                                      className="input"
                                      style={{ width: 92, minHeight: 34, padding: '4px 8px', fontWeight: 700 }}
                                      value={draftRoom}
                                      onChange={e => setEditingRoomBySec(prev => ({ ...prev, [sc.id]: e.target.value }))}
                                    />
                                    {isDirty && (
                                      <button type="button" className="btn btn-primary btn-sm" style={{ minHeight: 30, padding: '0 8px' }} onClick={() => handleUpdateSectionRoom(sc)} title="Save room change">
                                        <Check size={13} />
                                      </button>
                                    )}
                                  </div>
                                </td>
                                <td className="text-xs">{sc.building_name} · {sc.floor_label}</td>
                                <td>
                                  <div className="flex gap-2">
                                    <button type="button" className="btn btn-secondary btn-sm" style={{ minHeight: 28, padding: '0 8px', fontSize: 11 }} onClick={() => setMapTab('2d')}>2D</button>
                                    <button type="button" className="btn btn-primary btn-sm" style={{ minHeight: 28, padding: '0 8px', fontSize: 11 }} onClick={() => setMapTab('3d')}>3D</button>
                                  </div>
                                </td>
                                <td>
                                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleDeleteSection(sc)} title="Delete section mapping">
                                    <Trash2 size={14} color="var(--danger)" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}

              {mapTab === 'both' && (
                <div className="dual-map-grid">
                  <div className="card-solid" style={{ overflow: 'hidden' }}>
                    <div className="flex items-center justify-between" style={{ padding: '10px 14px', background: 'var(--ui-surface-alt)', borderBottom: '1px solid var(--border)' }}>
                      <span className="text-sm font-bold flex items-center gap-2"><MapIcon size={15} color="var(--olive-dark)" /> 2D Campus Map</span>
                      <span className="badge badge-approved">Live</span>
                    </div>
                    <iframe
                      src="./campus-2d/index.html?from=auto_stand"
                      title="Management 2D Map Side-by-Side"
                      style={{ width: '100%', height: 520, border: 'none', display: 'block', background: 'var(--map-bg)' }}
                      allow="microphone"
                      allowFullScreen
                    />
                  </div>
                  <div className="card-solid" style={{ overflow: 'hidden' }}>
                    <div className="flex items-center justify-between" style={{ padding: '10px 14px', background: 'var(--ui-surface-alt)', borderBottom: '1px solid var(--border)' }}>
                      <span className="text-sm font-bold flex items-center gap-2"><Box size={15} color="var(--terracotta)" /> 3D Campus Map</span>
                      <span className="badge badge-pending">Updated 3D</span>
                    </div>
                    <iframe
                      src="./campus-3d/index.html"
                      title="Management 3D Map Side-by-Side"
                      style={{ width: '100%', height: 520, border: 'none', display: 'block', background: 'var(--map-bg)' }}
                      allow="microphone"
                      allowFullScreen
                    />
                  </div>
                </div>
              )}

              {mapTab === '2d' && (
                <div className="embed-map-shell" style={{ height: 'calc(100vh - 250px)', minHeight: 580 }}>
                  <iframe
                    src="./campus-2d/index.html?from=auto_stand"
                    title="Management Full 2D Campus Map"
                    className="embed-map-iframe"
                    allow="microphone"
                    allowFullScreen
                  />
                </div>
              )}

              {mapTab === '3d' && (
                <div className="embed-map-shell" style={{ height: 'calc(100vh - 250px)', minHeight: 580 }}>
                  <iframe
                    src="./campus-3d/index.html"
                    title="Management Full 3D Campus Map"
                    className="embed-map-iframe"
                    allow="microphone"
                    allowFullScreen
                  />
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 16 }}>
                <form onSubmit={handleAddBuilding} className="card-solid p-5 flex-col gap-3" style={{ display: 'flex' }}>
                  <h2 style={{ margin: 0, fontSize: 16, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 6 }}><Plus size={16} /> {t('addBuilding')}</h2>
                  <div className="flex gap-2">
                    <input className="input" style={{ width: 96 }} required placeholder={t('buildingCode')} value={newBldg.code} onChange={e => setNewBldg(p => ({ ...p, code: e.target.value }))} />
                    <input className="input" required placeholder={t('buildingName')} value={newBldg.name} onChange={e => setNewBldg(p => ({ ...p, name: e.target.value }))} />
                  </div>
                  <div className="flex gap-2">
                    <input className="input" placeholder="Subtitle / wing info" value={newBldg.subtitle} onChange={e => setNewBldg(p => ({ ...p, subtitle: e.target.value }))} />
                    <input className="input" type="number" min={1} max={10} style={{ width: 96 }} value={newBldg.totalFloors} onChange={e => setNewBldg(p => ({ ...p, totalFloors: Number(e.target.value) }))} />
                  </div>
                  <button type="submit" className="btn btn-primary btn-sm">{t('addBuilding')}</button>
                </form>

                <form onSubmit={handleAddRoom} className="card-solid p-5 flex-col gap-3" style={{ display: 'flex' }}>
                  <h2 style={{ margin: 0, fontSize: 16, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 6 }}><Plus size={16} /> {t('addRoom')}</h2>
                  <div className="flex gap-2">
                    <select className="select" value={newRoom.building_id} onChange={e => {
                      const bid = e.target.value;
                      const fl = floors.find(f => f.building_id === bid);
                      setNewRoom(p => ({ ...p, building_id: bid, floor_id: fl?.id || '' }));
                    }}>
                      {buildings.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                    </select>
                    <select className="select" value={newRoom.floor_id} onChange={e => setNewRoom(p => ({ ...p, floor_id: e.target.value }))}>
                      {floors.filter(f => f.building_id === newRoom.building_id).map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
                    </select>
                  </div>
                  <div className="flex gap-2">
                    <input className="input" style={{ width: 115 }} required placeholder={t('roomCode')} value={newRoom.room_code} onChange={e => setNewRoom(p => ({ ...p, room_code: e.target.value }))} />
                    <input className="input" required placeholder={t('roomName')} value={newRoom.name} onChange={e => setNewRoom(p => ({ ...p, name: e.target.value }))} />
                  </div>
                  <div className="flex gap-2">
                    <select className="select" value={newRoom.room_type} onChange={e => setNewRoom(p => ({ ...p, room_type: e.target.value }))}>
                      <option value="classroom">Classroom</option>
                      <option value="lab">Laboratory</option>
                      <option value="office">Office</option>
                      <option value="staffroom">Staffroom</option>
                      <option value="hod">HOD Office</option>
                      <option value="seminar">Seminar Hall</option>
                      <option value="facility">Facility</option>
                    </select>
                    <select className="select" value={newRoom.side_hint} onChange={e => setNewRoom(p => ({ ...p, side_hint: e.target.value }))}>
                      <option value="left">Left</option>
                      <option value="right">Right</option>
                      <option value="ahead">Ahead</option>
                    </select>
                  </div>
                  <button type="submit" className="btn btn-primary btn-sm">{t('addRoom')}</button>
                </form>
              </div>

              <div className="card-solid p-5">
                <div className="flex items-center justify-between wrap gap-2 mb-3">
                  <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>{t('statRooms')} ({filteredRooms.length})</h2>
                  <input className="input" style={{ maxWidth: 260, minHeight: 40 }} placeholder={t('filterPlaceholder')} value={filterText} onChange={e => setFilterText(e.target.value)} />
                </div>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>{t('roomCode')}</th>
                        <th>{t('roomName')}</th>
                        <th>{t('buildingName')}</th>
                        <th>{t('floor')}</th>
                        <th>{t('roomType')}</th>
                        <th>2D / 3D Maps</th>
                        <th>{t('actions')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRooms.map(r => (
                        <tr key={r.id}>
                          <td className="font-bold">{r.room_code}</td>
                          <td>{r.name}</td>
                          <td>{r.building_name}</td>
                          <td>{r.floor_label}</td>
                          <td><span className="chip" style={{ fontSize: 11 }}>{r.room_type}</span></td>
                          <td>
                            <div className="flex gap-2">
                              <button type="button" className="btn btn-secondary btn-sm" style={{ minHeight: 30, padding: '0 9px', fontSize: 11.5 }} onClick={() => setMapTab('2d')}>2D</button>
                              <button type="button" className="btn btn-primary btn-sm" style={{ minHeight: 30, padding: '0 9px', fontSize: 11.5 }} onClick={() => setMapTab('3d')}>3D</button>
                            </div>
                          </td>
                          <td>
                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setConfirmDelete({ id: r.id, label: `${r.room_code} — ${r.name}` })}>
                              <Trash2 size={14} color="var(--danger)" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* SECTION 2: Path Management */}
          {section === 'paths' && (
            <div className="card-solid p-5">
              <div className="flex items-center justify-between wrap gap-2 mb-3">
                <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>{t('mgmtNavPaths')} ({filteredPaths.length})</h2>
                <input className="input" style={{ maxWidth: 260, minHeight: 40 }} placeholder={t('filterPlaceholder')} value={filterText} onChange={e => setFilterText(e.target.value)} />
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Pathway</th>
                      <th>{t('roomType')}</th>
                      <th>Status</th>
                      <th>{t('accessible')}</th>
                      <th>{t('actions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPaths.map(p => (
                      <tr key={p.id}>
                        <td>
                          <div className="font-bold">{p.label}</div>
                          <div className="text-xs text-muted">{p.from_label} ↔ {p.to_label}</div>
                        </td>
                        <td className="text-xs">{p.path_type}</td>
                        <td>
                          <span className={`badge ${p.status === 'available' ? 'badge-available' : p.status === 'blocked' ? 'badge-blocked' : 'badge-pending'}`}>
                            {p.status === 'available' ? t('pathAvailable') : p.status === 'blocked' ? t('pathBlocked') : t('pathTemp')}
                          </span>
                        </td>
                        <td>
                          <input type="checkbox" checked={Boolean(p.accessible)} onChange={e => updatePathStatus(p, p.status, e.target.checked)} style={{ accentColor: 'var(--olive)' }} />
                        </td>
                        <td>
                          <select
                            className="select"
                            style={{ minHeight: 36, padding: '4px 8px', minWidth: 165 }}
                            value={p.status}
                            onChange={e => updatePathStatus(p, e.target.value as NavEdge['status'])}
                          >
                            <option value="available">{t('pathAvailable')}</option>
                            <option value="temporarily_unavailable">{t('pathTemp')}</option>
                            <option value="blocked">{t('pathBlocked')}</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* SECTION 3: Update Requests */}
          {section === 'requests' && (
            <div className="card-solid p-5">
              <h2 style={{ margin: '0 0 14px', fontSize: 17, fontWeight: 800 }}>{t('mgmtNavRequests')}</h2>
              <div className="flex-col gap-3" style={{ display: 'flex' }}>
                {requests.map(rq => (
                  <div key={rq.id} style={{ padding: 16, borderRadius: 16, background: 'var(--bg)', border: '1px solid var(--border)' }}>
                    <div className="flex items-center justify-between wrap gap-2">
                      <div>
                        <span className="chip" style={{ fontSize: 11, marginRight: 8 }}>{rq.request_type.replace('_', ' ')}</span>
                        <span className="font-bold">{rq.title}</span>
                      </div>
                      <span className={`badge ${rq.status === 'approved' ? 'badge-approved' : rq.status === 'rejected' ? 'badge-rejected' : rq.status === 'info_required' ? 'badge-info' : 'badge-pending'}`}>
                        {t(`status_${rq.status}`)}
                      </span>
                    </div>
                    <div className="text-xs text-muted mt-2">By <strong>{rq.submitted_by_name}</strong> ({rq.submitted_by_role}) · {rq.reason}</div>
                    {rq.admin_comment && (
                      <div className="text-xs mt-1" style={{ color: 'var(--olive-dark)' }}><strong>{t('adminResponseLabel')}:</strong> {rq.admin_comment}</div>
                    )}
                    <div className="flex wrap gap-2 mt-3">
                      <input
                        className="input"
                        style={{ flex: 1, minWidth: 200, minHeight: 38 }}
                        placeholder={t('commentPlaceholder')}
                        value={commentByReq[rq.id] || ''}
                        onChange={e => setCommentByReq(prev => ({ ...prev, [rq.id]: e.target.value }))}
                      />
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => reviewRequest(rq.id, 'approved')}><Check size={14} /> {t('approve')}</button>
                      <button type="button" className="btn btn-route btn-sm" onClick={() => reviewRequest(rq.id, 'rejected')}><X size={14} /> {t('reject')}</button>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => reviewRequest(rq.id, 'info_required')}><HelpCircle size={14} /> {t('needInfo')}</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SECTION 4: Basic Staff Access + Audit Log */}
          {section === 'staff' && (
            <>
              <form onSubmit={handleAddStaff} className="card-solid p-5">
                <h2 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 6 }}><Plus size={16} /> {t('addFaculty')}</h2>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
                  <input className="input" required placeholder="Full Name" value={newStaff.full_name} onChange={e => setNewStaff(p => ({ ...p, full_name: e.target.value }))} />
                  <input className="input" type="email" required placeholder="Email (@viit.edu.in)" value={newStaff.email} onChange={e => setNewStaff(p => ({ ...p, email: e.target.value }))} />
                  <input className="input" type="password" required placeholder="Temporary Password" value={newStaff.password} onChange={e => setNewStaff(p => ({ ...p, password: e.target.value }))} />
                  <select className="select" value={newStaff.department_id} onChange={e => setNewStaff(p => ({ ...p, department_id: e.target.value }))}>
                    {departments.map(d => <option key={d.id} value={d.id}>{d.code} — {d.name}</option>)}
                  </select>
                  <select className="select" value={newStaff.role} onChange={e => setNewStaff(p => ({ ...p, role: e.target.value }))}>
                    <option value="faculty">Faculty</option>
                    <option value="management">Management</option>
                  </select>
                  <button type="submit" className="btn btn-primary">{t('addFaculty')}</button>
                </div>
              </form>

              <div className="card-solid p-5">
                <h2 style={{ margin: '0 0 12px', fontSize: 17, fontWeight: 800 }}>{t('mgmtNavStaff')}</h2>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Email</th>
                        <th>Role</th>
                        <th>Department</th>
                        <th>Status</th>
                        <th>{t('actions')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {staff.map(s => (
                        <tr key={s.id}>
                          <td className="font-bold">{s.full_name}</td>
                          <td className="text-xs">{s.email}</td>
                          <td><span className="chip" style={{ fontSize: 11 }}>{s.role}</span></td>
                          <td className="text-xs">{s.department_name || '—'}</td>
                          <td><span className={`badge ${s.is_active ? 'badge-approved' : 'badge-rejected'}`}>{s.is_active ? t('active') : t('inactive')}</span></td>
                          <td>
                            {s.id !== user.id && (
                              <button type="button" className="btn btn-secondary btn-sm" onClick={() => toggleStaffActive(s)}>
                                {s.is_active ? t('deactivate') : t('reactivate')}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="card-solid p-5">
                <h2 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 800 }}>{t('auditLogTitle')}</h2>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Action</th>
                        <th>Actor</th>
                        <th>Entity</th>
                        <th>Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {auditLogs.slice(0, 12).map(lg => (
                        <tr key={lg.id}>
                          <td className="font-bold text-xs">{lg.action}</td>
                          <td className="text-xs">{lg.actor_email}</td>
                          <td className="text-xs">{lg.entity_type} {lg.entity_id ? `(${lg.entity_id})` : ''}</td>
                          <td className="text-xs text-muted">{lg.created_at}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div className="modal-backdrop" onClick={() => setConfirmDelete(null)} role="dialog" aria-modal="true">
          <div className="modal-card" style={{ maxWidth: 420 }} onClick={e => e.stopPropagation()}>
            <h2 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 800 }}>{t('delete')}</h2>
            <p className="text-sm text-muted">{t('confirmDeleteMsg')}</p>
            <div className="font-bold mb-4">{confirmDelete.label}</div>
            <div className="flex justify-between gap-2">
              <button type="button" className="btn btn-secondary" onClick={() => setConfirmDelete(null)}>{t('cancel')}</button>
              <button type="button" className="btn btn-danger" onClick={handleDeleteRoom}>{t('confirm')}</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
