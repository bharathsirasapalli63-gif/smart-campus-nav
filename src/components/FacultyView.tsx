import React, { useEffect, useState } from 'react';
import { Calendar, Building2, ClipboardEdit, Map, LogOut, Clock, Send } from 'lucide-react';
import { apiFetch } from '../api';
import { AuthLoginCard } from './AuthLoginCard';
import type { AllocationRow, AuthUser, CampusRequest, TimetableRow } from '../types';

interface Props {
  token: string | null;
  user: AuthUser | null;
  onLogin: (token: string, user: AuthUser) => void;
  onLogout: () => void;
  showToast: (msg: string) => void;
  t: (k: string) => string;
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

export const FacultyView: React.FC<Props> = ({ token, user, onLogin, onLogout, showToast, t }) => {
  const [tab, setTab] = useState<'timetable' | 'allocations' | 'requests' | 'map'>('timetable');
  const [timetable, setTimetable] = useState<TimetableRow[]>([]);
  const [allocations, setAllocations] = useState<AllocationRow[]>([]);
  const [requests, setRequests] = useState<CampusRequest[]>([]);
  const [rooms, setRooms] = useState<Array<{ id: string; room_code: string; name: string; building_name: string; floor_label: string }>>([]);
  const [loading, setLoading] = useState(false);

  // Classroom Change Form
  const [ccTimetableId, setCcTimetableId] = useState('');
  const [ccRoomId, setCcRoomId] = useState('');
  const [ccReason, setCcReason] = useState('');

  // Period Change Form
  const [pcTimetableId, setPcTimetableId] = useState('');
  const [pcNewTime, setPcNewTime] = useState('');
  const [pcReason, setPcReason] = useState('');

  const loadDashboard = async (activeToken: string) => {
    setLoading(true);
    try {
      const res = await apiFetch<any>('/api/faculty/dashboard', {}, activeToken);
      setTimetable(res.timetable || []);
      setAllocations(res.allocations || []);
      setRequests(res.requests || []);
      setRooms(res.availableRooms || []);
      if (res.timetable?.length && !ccTimetableId) {
        setCcTimetableId(res.timetable[0].id);
        setPcTimetableId(res.timetable[0].id);
      }
      if (res.availableRooms?.length && !ccRoomId) {
        setCcRoomId(res.availableRooms[0].id);
      }
    } catch {
      onLogout();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token && user?.role === 'faculty') {
      loadDashboard(token);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, user?.id]);

  if (!token || !user || user.role !== 'faculty') {
    return <AuthLoginCard role="faculty" onSuccess={onLogin} t={t} />;
  }

  const todayCode = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date().getDay()];

  const submitClassroomChange = async (e: React.FormEvent) => {
    e.preventDefault();
    const tt = timetable.find(r => r.id === ccTimetableId);
    const targetRoom = rooms.find(r => r.id === ccRoomId);
    if (!tt || !targetRoom || !ccReason.trim()) return;
    try {
      await apiFetch('/api/faculty/requests', {
        method: 'POST',
        body: JSON.stringify({
          requestType: 'classroom_change',
          title: `Shift ${tt.subject} from ${tt.room_code} to ${targetRoom.room_code}`,
          details: {
            timetableId: tt.id,
            currentRoomCode: tt.room_code,
            requestedRoomId: targetRoom.id,
            requestedRoomCode: targetRoom.room_code,
            day: tt.day_of_week,
            period: tt.period_number,
          },
          reason: ccReason.trim(),
        }),
      }, token);
      setCcReason('');
      showToast(t('requestSubmitted'));
      loadDashboard(token);
    } catch (err: any) {
      showToast(err.message);
    }
  };

  const submitPeriodChange = async (e: React.FormEvent) => {
    e.preventDefault();
    const tt = timetable.find(r => r.id === pcTimetableId);
    if (!tt || !pcNewTime.trim() || !pcReason.trim()) return;
    try {
      await apiFetch('/api/faculty/requests', {
        method: 'POST',
        body: JSON.stringify({
          requestType: 'period_change',
          title: `Modify ${tt.day_of_week} P${tt.period_number} (${tt.subject}) → ${pcNewTime}`,
          details: {
            timetableId: tt.id,
            day: tt.day_of_week,
            period: tt.period_number,
            currentTime: `${tt.start_time}-${tt.end_time}`,
            requestedTime: pcNewTime.trim(),
            subject: tt.subject,
          },
          reason: pcReason.trim(),
        }),
      }, token);
      setPcNewTime('');
      setPcReason('');
      showToast(t('requestSubmitted'));
      loadDashboard(token);
    } catch (err: any) {
      showToast(err.message);
    }
  };

  const statusBadge = (status: string) => {
    if (status === 'approved') return 'badge badge-approved';
    if (status === 'rejected') return 'badge badge-rejected';
    if (status === 'info_required') return 'badge badge-info';
    return 'badge badge-pending';
  };

  return (
    <main className={tab === 'map' ? 'page-wrap-wide' : 'page-wrap'}>
      {/* Faculty profile bar */}
      <div className="card-solid p-5 mb-4 flex items-center justify-between wrap gap-3">
        <div>
          <div className="flex items-center gap-2 wrap mb-2">
            <span className="badge badge-approved">{user.employee_code || 'FACULTY'} · {user.department_code || 'VIIT'}</span>
            {token.startsWith('demo-') && <span className="badge badge-pending">Static Demo Preview (browser session)</span>}
          </div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>{user.full_name}</h1>
          <p className="text-sm text-muted" style={{ margin: '2px 0 0' }}>
            {user.designation} {user.staffroom_code ? `· Staffroom ${user.staffroom_code}` : ''}
          </p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onLogout}>
          <LogOut size={15} /> {t('logout')}
        </button>
      </div>

      {/* Tabs */}
      <div className="flex wrap gap-2 mb-4">
        <button type="button" className={`btn btn-sm ${tab === 'timetable' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('timetable')}>
          <Calendar size={15} /> {t('facTabTimetable')}
        </button>
        <button type="button" className={`btn btn-sm ${tab === 'allocations' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('allocations')}>
          <Building2 size={15} /> {t('facTabAllocations')}
        </button>
        <button type="button" className={`btn btn-sm ${tab === 'requests' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('requests')}>
          <ClipboardEdit size={15} /> {t('facTabRequests')} ({requests.length})
        </button>
        <button type="button" className={`btn btn-sm ${tab === 'map' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('map')}>
          <Map size={15} /> {t('facTabMap')}
        </button>
      </div>

      {loading && <div className="card-solid p-6 text-muted">{t('loading')}</div>}

      {/* A. Timetable */}
      {!loading && tab === 'timetable' && (
        <div className="card-solid p-5">
          <h2 style={{ margin: '0 0 14px', fontSize: 18, fontWeight: 800 }}>{t('facTabTimetable')}</h2>
          <div className="tt-grid">
            {DAYS.map(day => {
              const slots = timetable.filter(row => row.day_of_week === day);
              const isToday = day === todayCode;
              return (
                <div key={day} className={`tt-col ${isToday ? 'today' : ''}`}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-sm">{day}</span>
                    {isToday && <span className="badge badge-approved" style={{ fontSize: 10 }}>{t('todayLabel')}</span>}
                  </div>
                  {slots.length === 0 ? (
                    <div className="text-xs text-muted" style={{ padding: 8 }}>{t('noClassesToday')}</div>
                  ) : (
                    slots.map(s => (
                      <div key={s.id} className="tt-slot">
                        <div className="flex items-center justify-between text-xs font-semibold" style={{ color: 'var(--primary)' }}>
                          <span>P{s.period_number}</span>
                          <span className="flex items-center gap-1"><Clock size={11} /> {s.start_time}–{s.end_time}</span>
                        </div>
                        <div className="font-bold mt-1">{s.subject}</div>
                        <div className="text-xs text-muted">{s.class_section}</div>
                        <div className="text-xs font-semibold mt-1">{s.building_name} · {s.room_code}</div>
                      </div>
                    ))
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* B. Classroom & Lab Allocations */}
      {!loading && tab === 'allocations' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 16 }}>
          {allocations.map(al => (
            <div key={al.id} className="card-solid p-5 flex-col gap-2" style={{ display: 'flex' }}>
              <div className="flex items-center justify-between">
                <span className="badge badge-info" style={{ textTransform: 'capitalize' }}>{al.allocation_type}</span>
                <span className="text-xs text-muted">{al.academic_term}</span>
              </div>
              <div style={{ fontSize: 20, fontWeight: 800 }}>{al.room_code}</div>
              <div className="font-semibold text-sm">{al.room_name}</div>
              <div className="text-xs text-muted">{al.building_name} · {al.floor_label} · Cap {al.capacity}</div>
              {al.notes && <p className="text-xs text-muted" style={{ margin: '6px 0 0' }}>{al.notes}</p>}
            </div>
          ))}
        </div>
      )}

      {/* C, D, E. Change Requests & Status */}
      {!loading && tab === 'requests' && (
        <div className="flex-col gap-4" style={{ display: 'flex' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
            <form onSubmit={submitClassroomChange} className="card-solid p-5 flex-col gap-3" style={{ display: 'flex' }}>
              <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>{t('changeRoomTitle')}</h2>
              <div>
                <label className="label">{t('selectClassLabel')}</label>
                <select className="select" value={ccTimetableId} onChange={e => setCcTimetableId(e.target.value)}>
                  {timetable.map(row => (
                    <option key={row.id} value={row.id}>{row.day_of_week} P{row.period_number} — {row.subject} ({row.room_code})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">{t('requestedRoomLabel')}</label>
                <select className="select" value={ccRoomId} onChange={e => setCcRoomId(e.target.value)}>
                  {rooms.map(rm => (
                    <option key={rm.id} value={rm.id}>{rm.room_code} — {rm.name} ({rm.building_name})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">{t('reasonLabel')}</label>
                <textarea className="textarea" required value={ccReason} onChange={e => setCcReason(e.target.value)} />
              </div>
              <button type="submit" className="btn btn-primary">
                <Send size={15} /> {t('submitRequestBtn')}
              </button>
            </form>

            <form onSubmit={submitPeriodChange} className="card-solid p-5 flex-col gap-3" style={{ display: 'flex' }}>
              <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>{t('changePeriodTitle')}</h2>
              <div>
                <label className="label">{t('selectClassLabel')}</label>
                <select className="select" value={pcTimetableId} onChange={e => setPcTimetableId(e.target.value)}>
                  {timetable.map(row => (
                    <option key={row.id} value={row.id}>{row.day_of_week} P{row.period_number} ({row.start_time}–{row.end_time}) — {row.subject}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">{t('newTimeLabel')}</label>
                <input className="input" required placeholder="e.g. 14:30-15:25" value={pcNewTime} onChange={e => setPcNewTime(e.target.value)} />
              </div>
              <div>
                <label className="label">{t('reasonLabel')}</label>
                <textarea className="textarea" required value={pcReason} onChange={e => setPcReason(e.target.value)} />
              </div>
              <button type="submit" className="btn btn-primary">
                <Send size={15} /> {t('submitRequestBtn')}
              </button>
            </form>
          </div>

          <div className="card-solid p-5">
            <h2 style={{ margin: '0 0 12px', fontSize: 17, fontWeight: 800 }}>{t('myRequestsTitle')}</h2>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Request</th>
                    <th>{t('roomType')}</th>
                    <th>Status</th>
                    <th>{t('adminResponseLabel')}</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map(rq => (
                    <tr key={rq.id}>
                      <td>
                        <div className="font-bold">{rq.title}</div>
                        <div className="text-xs text-muted">{rq.reason}</div>
                      </td>
                      <td className="text-xs">{rq.request_type.replace('_', ' ')}</td>
                      <td><span className={statusBadge(rq.status)}>{t(`status_${rq.status}`)}</span></td>
                      <td className="text-xs text-muted">{rq.admin_comment || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* F. Verbatim Uploaded 3D Campus Map */}
      {tab === 'map' && (
        <div className="embed-map-shell" style={{ height: 'calc(100vh - 230px)', minHeight: 580, background: 'var(--map-bg)' }}>
          <iframe
            src="./campus-3d/index.html"
            title="VIIT Duvvada 3D Campus Map (Faculty)"
            className="embed-map-iframe"
            allow="microphone"
            allowFullScreen
          />
        </div>
      )}
    </main>
  );
};
