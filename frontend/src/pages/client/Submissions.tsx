import { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import { CheckCircle, XCircle, RotateCcw, Inbox, Loader2 } from 'lucide-react';
import ClientSidebar from '../../components/ClientSidebar';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';

interface AppEntry {
  id: string; workerId: string; taskTitle: string; amount: number; coverMessage: string;
  skills: string[]; status: string; appliedAt: string; submittedAt?: string; submissionText?: string;
}

type Tab = 'applications' | 'submissions';

export default function Submissions() {
  const [apps, setApps] = useState<AppEntry[]>([]);
  const [tab, setTab] = useState<Tab>('applications');
  const [confirmModal, setConfirmModal] = useState<AppEntry | null>(null);
  const [rejectModal, setRejectModal] = useState<AppEntry | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [processing, setProcessing] = useState(false);

  // Fetch all applications
  const fetchApps = () => {
    fetch(`${API_BASE}/api/applications/client/all`).then(r => r.json()).then(data => {
      if (data.applications) setApps(data.applications);
    }).catch(() => {});
  };

  useEffect(() => { fetchApps(); }, []);

  // Socket for real-time
  useEffect(() => {
    const socket = io(API_BASE);
    socket.on('connect', () => { socket.emit('join:client', 'demo-client'); });
    socket.on('new_application', (data: AppEntry) => { setApps(prev => [data, ...prev]); });
    socket.on('task_submitted', (data: { id: string; submissionText: string; submittedAt: string }) => {
      setApps(prev => prev.map(a => a.id === data.id ? { ...a, status: 'submitted', submissionText: data.submissionText, submittedAt: data.submittedAt } : a));
    });
    socket.on('application_status_changed', (data: { id: string; status: string }) => {
      setApps(prev => prev.map(a => a.id === data.id ? { ...a, status: data.status } : a));
    });
    return () => { socket.disconnect(); };
  }, []);

  // Actions
  const handleApproveApp = async (id: string) => {
    setProcessing(true);
    await fetch(`${API_BASE}/api/applications/${id}/approve`, { method: 'PATCH' });
    setApps(prev => prev.map(a => a.id === id ? { ...a, status: 'approved' } : a));
    setProcessing(false);
  };

  const handleRejectApp = async (id: string) => {
    setProcessing(true);
    await fetch(`${API_BASE}/api/applications/${id}/reject`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reason: rejectReason }) });
    setApps(prev => prev.map(a => a.id === id ? { ...a, status: 'rejected' } : a));
    setRejectModal(null); setRejectReason(''); setProcessing(false);
  };

  const [rateApp, setRateApp] = useState<AppEntry | null>(null);
  const [rateScores, setRateScores] = useState({ quality: 5, timeliness: 5, communication: 5 });
  const [rateFeedback, setRateFeedback] = useState('');

  const handlePayWork = async (app: AppEntry) => {
    setProcessing(true);
    await fetch(`${API_BASE}/api/applications/client/${app.id}/approve`, { method: 'POST' });
    setApps(prev => prev.map(a => a.id === app.id ? { ...a, status: 'completed' } : a));
    setConfirmModal(null); setProcessing(false);
    // Show rating prompt
    setRateApp(app);
  };

  const handleSubmitRating = async () => {
    if (!rateApp) return;
    await fetch(`${API_BASE}/api/applications/rate/${rateApp.id}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ qualityScore: rateScores.quality, timelinessScore: rateScores.timeliness, communicationScore: rateScores.communication, feedback: rateFeedback, clientId: 'demo-client' }),
    });
    setRateApp(null); setRateFeedback(''); setRateScores({ quality: 5, timeliness: 5, communication: 5 });
  };

  const pendingApps = apps.filter(a => a.status === 'pending');
  const submittedApps = apps.filter(a => a.status === 'submitted');
  const allOther = apps.filter(a => !['pending', 'submitted'].includes(a.status));

  return (
    <div className="lg:flex min-h-screen bg-[#F8FAFC] font-inter">
      <ClientSidebar />
      <main className="flex-1 p-4 pt-16 lg:pt-8 lg:p-8 overflow-x-hidden">
        <h1 className="text-xl font-bold text-gray-900 mb-4">Mga Submission at Aplikasyon</h1>

        {/* Tabs */}
        <div className="flex gap-1 mb-6 border-b border-gray-200">
          <button onClick={() => setTab('applications')} className={`px-4 py-2.5 text-sm font-medium border-b-2 ${tab === 'applications' ? 'border-[#E8A020] text-[#E8A020]' : 'border-transparent text-gray-500'}`}>
            Mga Aplikasyon {pendingApps.length > 0 && <span className="ml-1 bg-red-500 text-white text-[10px] px-1.5 py-0.5 rounded-full">{pendingApps.length}</span>}
          </button>
          <button onClick={() => setTab('submissions')} className={`px-4 py-2.5 text-sm font-medium border-b-2 ${tab === 'submissions' ? 'border-[#E8A020] text-[#E8A020]' : 'border-transparent text-gray-500'}`}>
            Submitted Work {submittedApps.length > 0 && <span className="ml-1 bg-blue-500 text-white text-[10px] px-1.5 py-0.5 rounded-full">{submittedApps.length}</span>}
          </button>
        </div>

        {/* Applications Tab */}
        {tab === 'applications' && (
          pendingApps.length === 0 ? <Empty msg="No pending applications. Workers will appear here when they apply to your tasks." /> : (
            <div className="space-y-4">
              {pendingApps.map(app => (
                <div key={app.id} className="bg-white rounded-2xl border border-gray-200 p-5 animate-[slideDown_0.3s_ease-out]">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <p className="text-sm font-bold text-gray-900">{app.taskTitle}</p>
                      <p className="text-xs text-gray-500">{app.workerId} · Applied {timeAgo(app.appliedAt)}</p>
                    </div>
                    <span className="px-2 py-0.5 bg-amber-50 text-amber-700 text-xs font-medium rounded">Pending</span>
                  </div>
                  {/* Skills */}
                  {app.skills && app.skills.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-2">{app.skills.map(s => <span key={s} className="px-2 py-0.5 bg-[#1B4F8A]/10 text-[#1B4F8A] text-[10px] font-medium rounded-full">{s}</span>)}</div>
                  )}
                  {/* Cover message */}
                  <div className="bg-gray-50 rounded-xl p-3 mb-4"><p className="text-xs text-gray-700 italic">"{app.coverMessage}"</p></div>
                  {/* Actions */}
                  <div className="flex gap-2">
                    <button onClick={() => handleApproveApp(app.id)} disabled={processing} className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#1D9E75] text-white text-sm font-medium rounded-xl"><CheckCircle size={14} /> Aprubahan</button>
                    <button onClick={() => setRejectModal(app)} className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 bg-red-500 text-white text-sm font-medium rounded-xl"><XCircle size={14} /> Tanggihan</button>
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {/* Submissions Tab */}
        {tab === 'submissions' && (
          submittedApps.length === 0 ? <Empty msg="No submitted work to review. Workers will submit their completed tasks here." /> : (
            <div className="space-y-4">
              {submittedApps.map(app => (
                <div key={app.id} className="bg-white rounded-2xl border border-gray-200 p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div><p className="text-sm font-bold text-gray-900">{app.taskTitle}</p><p className="text-xs text-gray-500">{app.workerId} · Submitted {timeAgo(app.submittedAt || app.appliedAt)}</p></div>
                    <span className="px-2 py-0.5 bg-blue-50 text-blue-700 text-xs font-medium rounded">Submitted</span>
                  </div>
                  {app.submissionText && <div className="bg-gray-50 rounded-xl p-3 mb-3"><p className="text-xs text-gray-700">{app.submissionText}</p></div>}
                  {(app as any).proofUrl && (
                    <div className="mb-4 flex items-center gap-3 p-2 bg-blue-50 rounded-xl">
                      {(app as any).proofType === 'photo' ? (
                        <img src={`${API_BASE}${(app as any).proofUrl}`} alt="Proof" className="w-20 h-14 object-cover rounded-lg" />
                      ) : (
                        <div className="w-10 h-10 bg-[#1B4F8A]/10 rounded-lg flex items-center justify-center"><Inbox size={16} className="text-[#1B4F8A]" /></div>
                      )}
                      <div>
                        <p className="text-xs font-medium text-gray-700">{(app as any).proofFilename || 'Proof attached'}</p>
                        <a href={`${API_BASE}${(app as any).proofUrl}`} target="_blank" rel="noreferrer" className="text-[10px] text-[#1B4F8A] font-medium hover:underline">I-download</a>
                      </div>
                    </div>
                  )}
                  <div className="flex gap-2">
                    <button onClick={() => setConfirmModal(app)} className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#1D9E75] text-white text-sm font-medium rounded-xl"><CheckCircle size={14} /> I-Approve at Bayaran</button>
                    <button className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#E8A020] text-white text-sm font-medium rounded-xl"><RotateCcw size={14} /> Revision</button>
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {/* Reject Modal */}
        {rejectModal && (
          <><div className="fixed inset-0 bg-black/40 z-40" onClick={() => setRejectModal(null)} />
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl p-6 max-w-sm w-full">
              <h3 className="text-base font-bold text-gray-900 mb-3">Tanggihan ang Application</h3>
              <p className="text-sm text-gray-600 mb-3">{rejectModal.workerId} — {rejectModal.taskTitle}</p>
              <textarea value={rejectReason} onChange={e => setRejectReason(e.target.value)} rows={2} placeholder="Dahilan ng pagtanggi (opsyonal)" className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm resize-none mb-4" />
              <div className="flex gap-2">
                <button onClick={() => setRejectModal(null)} className="flex-1 py-2.5 border border-gray-200 text-gray-600 text-sm rounded-xl">Cancel</button>
                <button onClick={() => handleRejectApp(rejectModal.id)} disabled={processing} className="flex-1 py-2.5 bg-red-500 text-white text-sm font-medium rounded-xl">{processing ? 'Processing...' : 'Tanggihan'}</button>
              </div>
            </div>
          </div></>
        )}

        {/* Pay Confirmation Modal */}
        {confirmModal && (
          <><div className="fixed inset-0 bg-black/40 z-40" onClick={() => setConfirmModal(null)} />
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl p-6 max-w-sm w-full">
              <h3 className="text-base font-bold text-gray-900 mb-3">Kumpirmahin ang Bayad</h3>
              <p className="text-sm text-gray-600 mb-2">Magpapadala ng <strong className="text-[#1B4F8A]">₱{confirmModal.amount.toLocaleString('en-PH')}</strong> sa {confirmModal.workerId}.</p>
              <div className="bg-gray-50 p-3 rounded-xl mb-4 text-xs text-gray-600 space-y-1">
                <p>• <strong>70%</strong> (₱{Math.round(confirmModal.amount * 0.7).toLocaleString('en-PH')}) → utang ng worker</p>
                <p>• <strong>30%</strong> (₱{Math.round(confirmModal.amount * 0.3).toLocaleString('en-PH')}) → wallet ng worker</p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => setConfirmModal(null)} className="flex-1 py-2.5 border border-gray-200 text-gray-600 text-sm rounded-xl">Hindi</button>
                <button onClick={() => handlePayWork(confirmModal)} disabled={processing} className="flex-1 py-2.5 bg-[#1D9E75] text-white text-sm font-medium rounded-xl">{processing ? 'Processing...' : 'Oo, Bayaran'}</button>
              </div>
            </div>
          </div></>
        )}

        {/* Rating Modal — appears after payment */}
        {rateApp && (
          <>
            <div className="fixed inset-0 bg-black/40 z-40" onClick={() => setRateApp(null)} />
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl shadow-2xl p-6 max-w-sm w-full">
                <h3 className="text-base font-bold text-gray-900 mb-1">Rate this Worker</h3>
                <p className="text-xs text-gray-500 mb-4">How was {rateApp.workerId}'s work on "{rateApp.taskTitle}"?</p>

                <div className="space-y-3 mb-4">
                  <RatingRow label="Quality of Work" value={rateScores.quality} onChange={v => setRateScores(s => ({ ...s, quality: v }))} />
                  <RatingRow label="Timeliness" value={rateScores.timeliness} onChange={v => setRateScores(s => ({ ...s, timeliness: v }))} />
                  <RatingRow label="Communication" value={rateScores.communication} onChange={v => setRateScores(s => ({ ...s, communication: v }))} />
                </div>

                <textarea value={rateFeedback} onChange={e => setRateFeedback(e.target.value)} rows={2} placeholder="Optional feedback for the worker..." className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs resize-none mb-4" />

                <div className="flex gap-2">
                  <button onClick={() => setRateApp(null)} className="flex-1 py-2.5 border border-gray-200 text-gray-600 text-sm rounded-xl">Skip</button>
                  <button onClick={handleSubmitRating} className="flex-1 py-2.5 bg-[#E8A020] text-white text-sm font-medium rounded-xl">Submit Rating</button>
                </div>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  return `${Math.floor(mins / 60)}h ago`;
}

function Empty({ msg }: { msg: string }) {
  return <div className="bg-white rounded-2xl border border-gray-200 p-12 flex flex-col items-center text-center"><Inbox size={40} className="text-gray-300 mb-3" /><p className="text-sm text-gray-500">{msg}</p></div>;
}


function RatingRow({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-xs text-gray-700">{label}</span>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map(star => (
          <button key={star} onClick={() => onChange(star)} className={`w-7 h-7 flex items-center justify-center rounded-full text-sm ${star <= value ? 'bg-[#E8A020] text-white' : 'bg-gray-100 text-gray-400'}`}>
            ★
          </button>
        ))}
      </div>
    </div>
  );
}
