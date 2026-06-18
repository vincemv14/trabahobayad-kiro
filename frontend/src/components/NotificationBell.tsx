import { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import { Bell, X, CheckCircle, AlertCircle, Briefcase, Target, Shield } from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';

interface Notif {
  id: string; type: string; title: string; message: string; isRead: boolean; actionUrl: string; createdAt: string;
}

function getDebtorId(): string {
  try { const p = localStorage.getItem('trabahobayad_profile'); if (p) return JSON.parse(p).id || ''; } catch {} return '';
}

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [notifs, setNotifs] = useState<Notif[]>([]);
  const [unread, setUnread] = useState(0);
  const debtorId = getDebtorId();

  // Fetch on mount
  useEffect(() => {
    if (!debtorId) return;
    fetch(`${API_BASE}/api/notifications/${debtorId}`).then(r => r.json()).then(d => setNotifs(d.notifications || [])).catch(() => {});
    fetch(`${API_BASE}/api/notifications/${debtorId}/unread-count`).then(r => r.json()).then(d => setUnread(d.count || 0)).catch(() => {});
  }, [debtorId]);

  // Socket — real-time notifications
  useEffect(() => {
    if (!debtorId) return;
    const socket = io(API_BASE);
    socket.on('connect', () => { socket.emit('join:debtor', debtorId); });
    socket.on('notification', (notif: Notif) => {
      setNotifs(prev => [notif, ...prev]);
      setUnread(prev => prev + 1);
    });
    return () => { socket.disconnect(); };
  }, [debtorId]);

  const markAllRead = async () => {
    await fetch(`${API_BASE}/api/notifications/read-all/${debtorId}`, { method: 'PATCH' });
    setNotifs(prev => prev.map(n => ({ ...n, isRead: true })));
    setUnread(0);
  };

  const markRead = async (id: string) => {
    await fetch(`${API_BASE}/api/notifications/${id}/read`, { method: 'PATCH' });
    setNotifs(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
    setUnread(prev => Math.max(0, prev - 1));
  };

  const getIcon = (type: string) => {
    if (type.includes('approved') || type.includes('met') || type.includes('milestone')) return <CheckCircle size={16} className="text-[#1D9E75]" />;
    if (type.includes('urgent') || type.includes('overdue') || type.includes('rejected')) return <AlertCircle size={16} className="text-red-500" />;
    if (type.includes('gig') || type.includes('task')) return <Briefcase size={16} className="text-[#1B4F8A]" />;
    if (type.includes('due') || type.includes('reminder')) return <Target size={16} className="text-[#E8A020]" />;
    if (type.includes('holiday')) return <Shield size={16} className="text-[#1D9E75]" />;
    return <Bell size={16} className="text-gray-500" />;
  };

  const getBorderColor = (type: string) => {
    if (type.includes('urgent') || type.includes('overdue') || type.includes('rejected')) return 'border-l-red-500';
    if (type.includes('approved') || type.includes('met') || type.includes('milestone') || type.includes('holiday')) return 'border-l-[#1D9E75]';
    if (type.includes('due') || type.includes('reminder')) return 'border-l-[#E8A020]';
    return 'border-l-[#1B4F8A]';
  };

  const timeAgo = (iso: string) => {
    const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (mins < 1) return 'Ngayon lang';
    if (mins < 60) return `${mins} min ang nakakaraan`;
    if (mins < 1440) return `${Math.floor(mins / 60)} oras ang nakakaraan`;
    return `${Math.floor(mins / 1440)} araw ang nakakaraan`;
  };

  if (!debtorId) return null;

  return (
    <div className="relative">
      {/* Bell Button */}
      <button onClick={() => setOpen(!open)} className="relative w-10 h-10 flex items-center justify-center rounded-full hover:bg-white/10 transition-colors">
        <Bell size={22} className="text-white" />
        {unread > 0 && (
          <span className="absolute top-0.5 right-0.5 w-5 h-5 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {/* Notification Panel */}
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-12 z-50 w-80 max-h-[70vh] bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden animate-[slideDown_0.2s_ease-out]">
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
              <h3 className="text-sm font-bold text-gray-900">Mga Abiso</h3>
              <div className="flex items-center gap-2">
                {unread > 0 && <button onClick={markAllRead} className="text-[10px] text-[#1B4F8A] font-medium">Basahin lahat</button>}
                <button onClick={() => setOpen(false)}><X size={16} className="text-gray-400" /></button>
              </div>
            </div>

            {/* Notification List */}
            <div className="overflow-y-auto max-h-[55vh]">
              {notifs.length === 0 ? (
                <div className="p-6 text-center">
                  <Bell size={24} className="text-gray-300 mx-auto mb-2" />
                  <p className="text-xs text-gray-400">Wala pang abiso. Mag-gig ka para magsimulang makatanggap ng updates!</p>
                </div>
              ) : (
                notifs.slice(0, 20).map(n => (
                  <button
                    key={n.id}
                    onClick={() => { markRead(n.id); if (n.actionUrl) window.location.href = n.actionUrl; setOpen(false); }}
                    className={`w-full text-left px-4 py-3 border-b border-gray-50 border-l-4 transition-colors ${getBorderColor(n.type)} ${!n.isRead ? 'bg-blue-50/50' : 'hover:bg-gray-50'}`}
                  >
                    <div className="flex gap-2.5">
                      <div className="shrink-0 mt-0.5">{getIcon(n.type)}</div>
                      <div className="flex-1 min-w-0">
                        <p className={`text-xs leading-tight ${!n.isRead ? 'font-semibold text-gray-900' : 'font-medium text-gray-700'}`}>{n.title}</p>
                        <p className="text-[10px] text-gray-500 mt-0.5 line-clamp-2">{n.message}</p>
                        <p className="text-[9px] text-gray-400 mt-1">{timeAgo(n.createdAt)}</p>
                      </div>
                      {!n.isRead && <div className="w-2 h-2 bg-[#1B4F8A] rounded-full shrink-0 mt-1.5" />}
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
