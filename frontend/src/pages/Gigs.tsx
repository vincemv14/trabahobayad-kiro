import { useState, useEffect, useCallback } from 'react';
import { io } from 'socket.io-client';
import { Zap, Clock, Star, Users, Send, Loader2, X, ChevronRight, Upload, Camera, FileText } from 'lucide-react';
import SplitVisualizer from '../components/SplitVisualizer';
import BottomNav from '../components/BottomNav';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';
function getDebtorId(): string { try { const p = localStorage.getItem('trabahobayad_profile'); if (p) return JSON.parse(p).id || ''; } catch {} return ''; }
function getDebtorSkills(): string[] { try { const p = localStorage.getItem('trabahobayad_profile'); if (p) return JSON.parse(p).skills || []; } catch {} return []; }

interface Gig { id: string; title: string; description: string; category: string; requiredSkills: string[]; payoutAmount: number; payoutType: string; paymentTimeline: string; estimatedTime: string; platform: string; fullDescription: string; howToDo: string[]; toolsNeeded: string[]; skillLevel: string; tipsForSuccess: string[]; applicantsCount: number; slots: number; filledSlots: number; whatToSubmit?: string; sampleOutput?: string; matchScore?: number; matchReasoning?: string; }
type GigStatus = 'none' | 'pending' | 'approved' | 'rejected' | 'in_progress' | 'submitted' | 'completed';
type Tab = 'Lahat' | 'Online Tasks' | 'Delivery' | 'Paglilinis' | 'Computer' | 'Tutoring' | 'Errands' | 'Repair' | 'Creative';
const TABS: Tab[] = ['Lahat', 'Online Tasks', 'Delivery', 'Paglilinis', 'Computer', 'Tutoring', 'Errands', 'Repair', 'Creative'];

const STATUS_CONFIG: Record<GigStatus, { label: string; color: string }> = {
  none: { label: '', color: '' },
  pending: { label: 'Naghihintay', color: 'bg-gray-200 text-gray-600' },
  approved: { label: 'Approved ✓', color: 'bg-[#1D9E75]/15 text-[#1D9E75]' },
  rejected: { label: 'Hindi Natanggap', color: 'bg-red-100 text-red-600' },
  in_progress: { label: 'In Progress', color: 'bg-[#E8A020]/15 text-[#E8A020]' },
  submitted: { label: 'Naghihintay ng Bayad', color: 'bg-[#1B4F8A]/15 text-[#1B4F8A]' },
  completed: { label: 'Kumpleto ✓', color: 'bg-amber-100 text-amber-700' },
};

export default function Gigs() {
  const [gigs, setGigs] = useState<Gig[]>([]);
  const [activeTab, setActiveTab] = useState<Tab>('Lahat');
  const [appStates, setAppStates] = useState<Map<string, { status: GigStatus; appId: string; rejectionReason?: string }>>(new Map());
  const [applyGig, setApplyGig] = useState<Gig | null>(null);
  const [detailGig, setDetailGig] = useState<Gig | null>(null);
  const [submitGig, setSubmitGig] = useState<Gig | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [newBadges, setNewBadges] = useState<Set<string>>(new Set());
  const [taskCount, setTaskCount] = useState({ active_count: 0, limit: 5, remaining_slots: 5 });
  const atLimit = taskCount.remaining_slots <= 0;

  const [matchScores, setMatchScores] = useState<Map<string, { score: number; reasoning: string }>>(new Map());
  const [scoringLoading, setScoringLoading] = useState(true);
  const [lowMatchGigs, setLowMatchGigs] = useState<Gig[]>([]);
  const [showLowMatch, setShowLowMatch] = useState(false);

  // Fetch gigs with smart matching + existing applications
  useEffect(() => {
    const debtorId = getDebtorId();
    const gigsPromise = debtorId
      ? fetch(`${API_BASE}/api/gigs/feed/${debtorId}`).then(r => r.json())
      : fetch(`${API_BASE}/api/gigs`).then(r => r.json()).then(d => ({ highMatch: (d.gigs || []).map((g: Gig) => ({ ...g, matchScore: 50, matchReasoning: '' })), lowMatch: [] }));

    Promise.all([
      gigsPromise,
      debtorId ? fetch(`${API_BASE}/api/applications/debtor/${debtorId}`).then(r => r.json()) : Promise.resolve({ applications: [] }),
      debtorId ? fetch(`${API_BASE}/api/applications/task-count/${debtorId}`).then(r => r.json()) : Promise.resolve({ active_count: 0, limit: 5, remaining_slots: 5 }),
    ]).then(([matchData, appsData, countData]) => {
      const high = matchData.highMatch || [];
      const low = matchData.lowMatch || [];
      setGigs(high);
      setLowMatchGigs(low);

      // Store scores
      const scoreMap = new Map<string, { score: number; reasoning: string }>();
      [...high, ...low].forEach((g: Gig & { matchScore?: number; matchReasoning?: string }) => {
        scoreMap.set(g.id, { score: g.matchScore || 50, reasoning: g.matchReasoning || '' });
      });
      setMatchScores(scoreMap);

      const map = new Map<string, { status: GigStatus; appId: string; rejectionReason?: string }>();
      (appsData.applications || []).forEach((a: { gigId: string; id: string; status: GigStatus; rejectionReason?: string }) => {
        map.set(a.gigId, { status: a.status, appId: a.id, rejectionReason: a.rejectionReason });
      });
      setAppStates(map);
      setTaskCount(countData);
      setLoading(false);
      setScoringLoading(false);
    }).catch(() => { setLoading(false); setScoringLoading(false); });
  }, []);

  // Socket
  useEffect(() => {
    const debtorId = getDebtorId();
    if (!debtorId) return;
    const socket = io(API_BASE);
    socket.on('connect', () => { socket.emit('join:debtor', debtorId); });

    socket.on('application_approved', (data: { gigId: string; taskTitle: string }) => {
      setAppStates(prev => { const m = new Map(prev); const e = m.get(data.gigId); if (e) m.set(data.gigId, { ...e, status: 'approved' }); return m; });
      setToast(`Na-approve ka! Simulan mo na ang trabaho para sa "${data.taskTitle}". 🎉`);
    });

    socket.on('application_rejected', (data: { gigId: string; taskTitle: string; reason?: string }) => {
      setAppStates(prev => { const m = new Map(prev); const e = m.get(data.gigId); if (e) m.set(data.gigId, { ...e, status: 'rejected', rejectionReason: data.reason }); return m; });
      setToast(`Hindi natanggap ngayon para sa "${data.taskTitle}". Huwag sumuko — mag-apply sa iba!`);
    });

    socket.on('new_gig', (gig: Gig & { mappedTab?: string }) => {
      setGigs(prev => [gig, ...prev]);
      // Show notification dot on the category tab
      if (gig.category || gig.mappedTab) {
        setNewBadges(prev => new Set(prev).add(gig.category || gig.mappedTab || ''));
      }
      setToast(`Bagong gig naka-post: "${gig.title}" — ₱${gig.payoutAmount}! 🆕`);
      // Auto-remove "new" banner after 3 seconds
      setTimeout(() => setNewBadges(prev => { const n = new Set(prev); n.delete(gig.category || ''); return n; }), 3000);
    });
    socket.on('payment_received', (data: { taskTitle: string; debtShare: number }) => { setToast(`Bayad na! ₱${data.debtShare} sa utang mo. 🎉`); });

    return () => { socket.disconnect(); };
  }, []);

  useEffect(() => { if (toast) { const t = setTimeout(() => setToast(null), 5000); return () => clearTimeout(t); } }, [toast]);

  // Apply
  const handleApply = useCallback(async (gig: Gig, coverMessage: string) => {
    const debtorId = getDebtorId();
    if (!debtorId) { setToast('Mag-register muna.'); return; }
    if (atLimit) { setToast('Naabot mo na ang 5-task limit. Kumpletuhin muna ang isang task.'); return; }
    try {
      const res = await fetch(`${API_BASE}/api/applications`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ debtorId, gigId: gig.id, taskTitle: gig.title, amount: gig.payoutAmount, coverMessage }) });
      const data = await res.json();
      if (data.error === 'task_limit_reached') {
        setToast(data.message);
        setTaskCount({ active_count: data.active_count, limit: data.limit, remaining_slots: 0 });
        return;
      }
      if (data.success) {
        setAppStates(prev => new Map(prev).set(gig.id, { status: 'pending', appId: data.application.id }));
        setTaskCount(prev => ({ ...prev, active_count: prev.active_count + 1, remaining_slots: prev.remaining_slots - 1 }));
        setApplyGig(null);
        setToast('Na-submit na ang application mo! Hintayin ang approval.');
      }
    } catch { setToast('Error. Subukan muli.'); }
  }, [atLimit]);

  // Start work (only after approval)
  const handleStart = useCallback(async (gigId: string) => {
    const info = appStates.get(gigId);
    if (!info || info.status !== 'approved') return;
    try {
      const res = await fetch(`${API_BASE}/api/applications/${info.appId}/start`, { method: 'PATCH' });
      if ((await res.json()).success) {
        setAppStates(prev => new Map(prev).set(gigId, { ...info, status: 'in_progress' }));
        setToast('Nagsimula ka na! Kumpletuhin ang trabaho.');
      }
    } catch {}
  }, [appStates]);

  // Submit work
  const handleSubmitWork = useCallback(async (text: string) => {
    if (!submitGig) return;
    const info = appStates.get(submitGig.id);
    if (!info) return;
    try {
      const res = await fetch(`${API_BASE}/api/applications/${info.appId}/submit`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ submissionText: text }) });
      if ((await res.json()).success) {
        setAppStates(prev => new Map(prev).set(submitGig.id, { ...info, status: 'submitted' }));
        setSubmitGig(null);
        setToast('Na-submit na! Hintayin ang bayad.');
      }
    } catch { setToast('Error. Subukan muli.'); }
  }, [submitGig, appStates]);

  const getStatus = (gigId: string): GigStatus => appStates.get(gigId)?.status || 'none';
  const filteredGigs = activeTab === 'Lahat' ? gigs : gigs.filter(g => g.category === activeTab);
  const filteredLowMatch = activeTab === 'Lahat' ? lowMatchGigs : lowMatchGigs.filter(g => g.category === activeTab);

  if (loading) return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center gap-3">
      <Loader2 className="animate-spin text-[#1B4F8A]" size={32} />
      {scoringLoading && <p className="text-sm text-gray-500">Ini-analyze ng AI ang iyong mga skills...</p>}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] font-inter pb-20">
      {toast && <div className="fixed top-4 left-4 right-4 z-50 max-w-md mx-auto lg:max-w-lg animate-[slideDown_0.3s_ease-out]"><div className="bg-[#1D9E75] text-white px-4 py-3 rounded-2xl shadow-lg text-sm font-medium text-center">{toast}</div></div>}

      <header className="bg-white sticky top-0 z-10 px-4 pt-4 pb-3 border-b border-[#E5E7EB]">
        <div className="max-w-5xl mx-auto">
          <h1 className="text-[20px] font-bold text-[#1B4F8A]">Mga Gig Para Sa Iyo</h1>
          <p className="text-[13px] text-gray-500 mt-0.5">Mag-apply muna, hintayin ang approval, saka lang simulan</p>
        </div>
      </header>

      <div className="bg-white border-b border-[#E5E7EB] overflow-x-auto scrollbar-hide">
        <div className="max-w-5xl mx-auto flex gap-1 px-4 py-2">
          {TABS.map(tab => (
            <button key={tab} onClick={() => { setActiveTab(tab); setNewBadges(prev => { const n = new Set(prev); n.delete(tab); return n; }); }} className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium min-h-[32px] relative ${activeTab === tab ? 'bg-[#1B4F8A] text-white' : 'bg-gray-100 text-gray-600'}`}>
              {tab}
              {newBadges.has(tab) && <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-red-500 rounded-full animate-pulse" />}
            </button>
          ))}
        </div>
      </div>

      <main className="max-w-5xl mx-auto px-4 py-4">
        {/* Task slot indicator */}
        <div className={`flex items-center gap-3 p-3 rounded-xl mb-3 ${atLimit ? 'bg-red-50 border border-red-200' : taskCount.active_count >= 3 ? 'bg-amber-50 border border-amber-200' : 'bg-gray-50 border border-gray-100'}`}>
          <div className="flex-1">
            <p className={`text-xs font-medium ${atLimit ? 'text-red-700' : taskCount.active_count >= 3 ? 'text-amber-700' : 'text-gray-700'}`}>
              Aktibong Tasks: {taskCount.active_count} / {taskCount.limit}
            </p>
            {atLimit && <p className="text-[10px] text-red-500 mt-0.5">Kumpletuhin muna ang isang task para makakuha ng bagong slot</p>}
          </div>
          <div className="flex gap-0.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className={`w-3 h-3 rounded-full ${i < taskCount.active_count ? (atLimit ? 'bg-red-400' : taskCount.active_count >= 3 ? 'bg-amber-400' : 'bg-[#1D9E75]') : 'bg-gray-200'}`} />
            ))}
          </div>
        </div>

        <p className="text-xs text-gray-500 mb-3 font-medium">Para sa Iyo — Base sa Iyong Skills</p>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredGigs.map(gig => {
            const status = getStatus(gig.id);
            const scoreInfo = matchScores.get(gig.id);
            return <GigCard key={gig.id} gig={gig} status={status} matchScore={scoreInfo?.score || (gig as any).matchScore || 50} matchReasoning={scoreInfo?.reasoning || (gig as any).matchReasoning || ''} rejectionReason={appStates.get(gig.id)?.rejectionReason} onApply={() => setApplyGig(gig)} onStart={() => handleStart(gig.id)} onSubmit={() => setSubmitGig(gig)} onDetail={() => setDetailGig(gig)} />;
          })}
        </div>
        {filteredGigs.length === 0 && <p className="text-center text-gray-400 py-12">Walang tugmang gig sa category na ito para sa iyong skills.</p>}

        {/* Low Match Section — collapsed by default */}
        {filteredLowMatch.length > 0 && (
          <div className="mt-6">
            <button onClick={() => setShowLowMatch(!showLowMatch)} className="w-full flex items-center justify-between px-4 py-3 bg-gray-100 rounded-xl text-xs font-medium text-gray-600">
              <span>Iba pang Available na Gigs ({filteredLowMatch.length})</span>
              <span className={`transition-transform ${showLowMatch ? 'rotate-180' : ''}`}>▼</span>
            </button>
            {showLowMatch && (
              <div className="mt-3 space-y-3">
                <p className="text-[10px] text-gray-400 px-1">Hindi gaanong tugma sa iyong current skills</p>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 opacity-75">
                  {filteredLowMatch.map(gig => {
                    const status = getStatus(gig.id);
                    const scoreInfo = matchScores.get(gig.id);
                    return <GigCard key={gig.id} gig={gig} status={status} matchScore={scoreInfo?.score || (gig as any).matchScore || 20} matchReasoning={scoreInfo?.reasoning || (gig as any).matchReasoning || ''} rejectionReason={appStates.get(gig.id)?.rejectionReason} onApply={() => setApplyGig(gig)} onStart={() => handleStart(gig.id)} onSubmit={() => setSubmitGig(gig)} onDetail={() => setDetailGig(gig)} />;
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {applyGig && <ApplyModal gig={applyGig} onClose={() => setApplyGig(null)} onSubmit={(msg) => handleApply(applyGig, msg)} />}
      {detailGig && <GigDetail gig={detailGig} onClose={() => setDetailGig(null)} onApply={() => { setDetailGig(null); setApplyGig(detailGig); }} />}
      {submitGig && <SubmitModal onClose={() => setSubmitGig(null)} onSubmit={handleSubmitWork} />}
      <BottomNav />
    </div>
  );
}

// =============================================================================
function GigCard({ gig, status, matchScore, matchReasoning, rejectionReason, onApply, onStart, onSubmit, onDetail }: { gig: Gig; status: GigStatus; matchScore: number; matchReasoning: string; rejectionReason?: string; onApply: () => void; onStart: () => void; onSubmit: () => void; onDetail: () => void }) {
  const [showTooltip, setShowTooltip] = useState(false);
  const cfg = STATUS_CONFIG[status];

  const getScoreBadge = () => {
    if (matchScore >= 90) return { bg: 'bg-[#1D9E75]/15 text-[#1D9E75]', label: 'Napakagaling!' };
    if (matchScore >= 75) return { bg: 'bg-[#1B4F8A]/15 text-[#1B4F8A]', label: 'Maganda' };
    if (matchScore >= 60) return { bg: 'bg-[#E8A020]/15 text-[#E8A020]', label: 'Katamtaman' };
    return { bg: 'bg-gray-100 text-gray-500', label: 'Mababa' };
  };
  const scoreBadge = getScoreBadge();
  const actionBtn = () => {
    switch (status) {
      case 'none': return <button onClick={e => { e.stopPropagation(); onApply(); }} className="px-3 py-1.5 bg-[#1B4F8A] text-white text-xs font-semibold rounded-lg min-h-[36px]">Mag-apply</button>;
      case 'pending': return <span className="px-3 py-1.5 bg-gray-100 text-gray-500 text-xs rounded-lg">Hinihintay...</span>;
      case 'approved': return <button onClick={e => { e.stopPropagation(); onStart(); }} className="px-3 py-1.5 bg-[#1D9E75] text-white text-xs font-semibold rounded-lg min-h-[36px]">Simulan</button>;
      case 'rejected': return <button onClick={e => { e.stopPropagation(); onApply(); }} className="px-3 py-1.5 bg-gray-200 text-gray-600 text-xs rounded-lg min-h-[36px]">Mag-apply ulit</button>;
      case 'in_progress': return <button onClick={e => { e.stopPropagation(); onSubmit(); }} className="px-3 py-1.5 bg-[#E8A020] text-white text-xs font-semibold rounded-lg min-h-[36px]">Tapos na</button>;
      case 'submitted': return <span className="px-3 py-1.5 bg-[#1B4F8A]/10 text-[#1B4F8A] text-xs rounded-lg">Hinihintay...</span>;
      case 'completed': return <span className="px-3 py-1.5 bg-amber-100 text-amber-700 text-xs font-semibold rounded-lg">Done ✓</span>;
    }
  };

  return (
    <article className="bg-white rounded-2xl shadow-sm p-4 border border-gray-50 flex flex-col cursor-pointer hover:shadow-md transition-shadow" onClick={onDetail}>
      <div className="flex items-start justify-between gap-2 mb-2">
        <h3 className="text-sm font-bold text-gray-900 leading-tight flex-1">{gig.title}</h3>
        <button
          onClick={e => { e.stopPropagation(); setShowTooltip(!showTooltip); }}
          className={`shrink-0 flex items-center gap-0.5 px-2 py-0.5 rounded-lg text-[10px] font-bold relative ${scoreBadge.bg}`}
        >
          <Star size={10} />{matchScore}% Match
          {showTooltip && matchReasoning && (
            <div className="absolute top-full right-0 mt-1 w-48 bg-gray-900 text-white text-[10px] p-2 rounded-lg shadow-lg z-10 font-normal leading-relaxed" onClick={e => e.stopPropagation()}>
              <p className="font-semibold mb-0.5">Bakit ganito ang score mo:</p>
              <p>{matchReasoning}</p>
            </div>
          )}
        </button>
      </div>
      <div className="flex items-center gap-1.5 mb-2 flex-wrap">
        <span className="text-[10px] bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">{gig.platform}</span>
        <span className="text-[10px] text-gray-400 flex items-center gap-0.5"><Clock size={9} />{gig.paymentTimeline}</span>
        <span className="text-[10px] text-gray-400 flex items-center gap-0.5"><Users size={9} />{gig.applicantsCount} nag-apply</span>
        {status !== 'none' && <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${cfg.color}`}>{cfg.label}</span>}
      </div>
      {rejectionReason && status === 'rejected' && <p className="text-[10px] text-red-500 mb-2 italic">Dahilan: {rejectionReason}</p>}
      <p className="text-xs text-gray-500 mb-3 line-clamp-2">{gig.description}</p>
      <div className="flex items-center justify-between mt-auto">
        <div className="flex items-center gap-1"><Zap size={14} className="text-[#E8A020]" /><span className="text-sm font-bold text-[#E8A020]">₱{gig.payoutAmount}</span></div>
        {actionBtn()}
      </div>
    </article>
  );
}

// =============================================================================
function ApplyModal({ gig, onClose, onSubmit }: { gig: Gig; onClose: () => void; onSubmit: (msg: string) => void }) {
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const skills = getDebtorSkills();
  const debtShare = Math.round(gig.payoutAmount * 0.7);
  const debtorShare = gig.payoutAmount - debtShare;

  const handleSubmit = async () => { if (!message.trim()) return; setSubmitting(true); await onSubmit(message); setSubmitting(false); };

  return (
    <>
      <div className="fixed inset-0 bg-black/40 z-[60]" onClick={onClose} />
      <div className="fixed bottom-16 left-0 right-0 z-[60] animate-[slideUp_0.3s_ease-out] md:bottom-0 md:inset-0 md:flex md:items-center md:justify-center">
        <div className="bg-white rounded-t-3xl md:rounded-2xl shadow-2xl px-5 pt-4 pb-6 md:max-w-md md:w-full overflow-y-auto" style={{ maxHeight: 'calc(85vh - 64px)' }}>
          <div className="flex justify-center mb-3 md:hidden"><div className="w-10 h-1 bg-gray-300 rounded-full" /></div>
          <button onClick={onClose} className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full bg-gray-100"><X size={16} /></button>

          <h2 className="text-lg font-bold text-gray-900 mb-1">{gig.title}</h2>
          <p className="text-sm text-[#E8A020] font-semibold mb-4">₱{gig.payoutAmount} / {gig.payoutType}</p>

          {/* Matched skills */}
          {skills.length > 0 && (
            <div className="mb-4">
              <p className="text-xs text-gray-500 mb-1.5">Iyong mga skill na match:</p>
              <div className="flex flex-wrap gap-1.5">{skills.map(s => <span key={s} className="px-2 py-1 bg-[#1B4F8A]/10 text-[#1B4F8A] text-[10px] font-medium rounded-lg">{s}</span>)}</div>
            </div>
          )}

          {/* Cover message */}
          <div className="mb-4">
            <label className="text-xs font-medium text-gray-700 mb-1.5 block">Bakit ka angkop para sa trabahong ito? *</label>
            <textarea value={message} onChange={e => setMessage(e.target.value)} rows={3} placeholder="Isulat kung bakit magaling ka sa ganitong uri ng trabaho (2-3 pangungusap)..." className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#1B4F8A]/20" />
          </div>

          {/* Split preview */}
          <div className="bg-[#F8FAFC] rounded-xl p-3 mb-4">
            <p className="text-xs text-gray-500 mb-1">Kapag na-approve at natapos:</p>
            <SplitVisualizer grossAmount={gig.payoutAmount} debtShare={debtShare} debtorShare={debtorShare} splitRatio={0.7} />
          </div>

          <button onClick={handleSubmit} disabled={!message.trim() || submitting} className="w-full py-3.5 bg-[#1B4F8A] text-white font-semibold rounded-2xl min-h-[48px] disabled:opacity-50 flex items-center justify-center gap-2">
            {submitting ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Isumite ang Application
          </button>
          <button onClick={onClose} className="w-full py-2 text-gray-500 text-sm mt-2 min-h-[44px]">Bumalik</button>
        </div>
      </div>
    </>
  );
}

// =============================================================================
function GigDetail({ gig, onClose, onApply }: { gig: Gig; onClose: () => void; onApply: () => void }) {
  const [tab, setTab] = useState<'details' | 'how' | 'tools' | 'submit'>('details');
  const g = gig as Gig & { whatToSubmit?: string; sampleOutput?: string; matchScore?: number; matchReasoning?: string };
  return (
    <>
      <div className="fixed inset-0 bg-black/40 z-[60]" onClick={onClose} />
      <div className="fixed bottom-16 left-0 right-0 z-[60] animate-[slideUp_0.3s_ease-out] md:bottom-0 md:inset-0 md:flex md:items-center md:justify-center">
        <div className="bg-white rounded-t-3xl md:rounded-2xl shadow-2xl md:max-w-lg md:w-full overflow-hidden flex flex-col" style={{ maxHeight: 'calc(90vh - 64px)' }}>
          {/* Header */}
          <div className="shrink-0 bg-white px-5 pt-4 pb-2 border-b border-gray-100 flex items-center justify-between">
            <h2 className="text-base font-bold text-gray-900 pr-8">{gig.title}</h2>
            <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full bg-gray-100"><X size={16} /></button>
          </div>
          {/* Tabs */}
          <div className="shrink-0 flex gap-1 px-5 py-2 border-b border-gray-50">
            {(['details','how','tools','submit'] as const).map(t => <button key={t} onClick={() => setTab(t)} className={`px-3 py-1.5 rounded-full text-xs font-medium ${tab===t?'bg-[#1B4F8A] text-white':'bg-gray-100 text-gray-600'}`}>{t==='details'?'Detalye':t==='how'?'Paano Gawin':t==='tools'?'Kailangan':'Isusumite'}</button>)}
          </div>
          {/* Scrollable Content */}
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3 text-sm text-gray-700">
            {tab==='details'&&<><p>{gig.fullDescription}</p><div className="grid grid-cols-2 gap-2 text-xs"><div className="bg-gray-50 p-2 rounded-lg"><span className="text-gray-500">Bayad:</span> <strong>₱{gig.payoutAmount}</strong> {gig.payoutType}</div><div className="bg-gray-50 p-2 rounded-lg"><span className="text-gray-500">Timeline:</span> <strong>{gig.paymentTimeline}</strong></div><div className="bg-gray-50 p-2 rounded-lg"><span className="text-gray-500">Oras:</span> <strong>{gig.estimatedTime}</strong></div><div className="bg-gray-50 p-2 rounded-lg"><span className="text-gray-500">Level:</span> <strong>{gig.skillLevel}</strong></div></div><p className="text-xs text-gray-400">{gig.applicantsCount} na ang nag-apply · {(gig.slots || 10) - (gig.filledSlots || 0)} slot pa ang available</p></>}
            {tab==='how'&&<ol className="list-none space-y-3">{(gig.howToDo||[]).map((s,i)=><li key={i} className="flex gap-3"><span className="w-6 h-6 bg-[#1B4F8A] text-white rounded-full flex items-center justify-center text-[10px] font-bold shrink-0">{i+1}</span><span className="text-xs text-gray-700 pt-0.5">{s}</span></li>)}</ol>}
            {tab==='tools'&&<ul className="space-y-2">{(gig.toolsNeeded||[]).map((t,i)=><li key={i} className="flex items-center gap-2 text-xs"><ChevronRight size={12} className="text-[#1B4F8A]" />{t}</li>)}</ul>}
            {tab==='submit'&&<div className="space-y-3"><div className="bg-[#1B4F8A]/5 border border-[#1B4F8A]/20 rounded-xl p-3"><p className="text-xs font-medium text-[#1B4F8A] mb-1">Anong isusumite mo:</p><p className="text-xs text-gray-700">{g.whatToSubmit || 'Screenshot o file ng completed work'}</p></div>{g.sampleOutput && <div className="bg-gray-50 rounded-xl p-3"><p className="text-xs font-medium text-gray-600 mb-1">Halimbawa ng magandang output:</p><p className="text-[11px] text-gray-500 whitespace-pre-line">{g.sampleOutput}</p></div>}<div className="bg-amber-50 rounded-xl p-3"><p className="text-xs font-medium text-amber-700 mb-1">Pagkatapos mag-submit:</p><p className="text-[11px] text-amber-600">I-review ng kliyente ang iyong trabaho. Kapag approved, awtomatikong mababayaran ka at mapupunta ang split sa iyong wallet.</p></div></div>}
          </div>
          {/* Sticky Action Button — above bottom nav on mobile */}
          <div className="shrink-0 px-5 py-4 border-t border-gray-100 bg-white" style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom, 16px))' }}>
            <button onClick={onApply} className="w-full py-3.5 bg-[#1B4F8A] text-white font-semibold rounded-2xl min-h-[48px]">Mag-apply sa Gig na Ito</button>
          </div>
        </div>
      </div>
    </>
  );
}

// =============================================================================
function SubmitModal({ onClose, onSubmit }: { onClose: () => void; onSubmit: (text: string) => void }) {
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) setFile(e.target.files[0]);
  };

  const handle = async () => {
    if (text.length < 20) return;
    setLoading(true);
    await onSubmit(text);
    setLoading(false);
  };

  const isValid = text.length >= 20;

  return (
    <>
      <div className="fixed inset-0 bg-black/40 z-[60]" onClick={onClose} />
      <div className="fixed bottom-16 left-0 right-0 z-[60] animate-[slideUp_0.3s_ease-out] md:bottom-0 md:inset-0 md:flex md:items-center md:justify-center">
        <div className="bg-white rounded-t-3xl md:rounded-2xl shadow-2xl px-5 pt-4 pb-6 md:max-w-md md:w-full max-h-[80vh] overflow-y-auto">
          <h2 className="text-base font-bold text-gray-900 mb-1">I-submit ang Iyong Trabaho</h2>
          <p className="text-xs text-gray-500 mb-4">Ipakita sa kliyente na natapos mo na ang trabaho</p>

          {/* Required text description */}
          <label className="text-xs font-medium text-gray-700 mb-1.5 block">Ilarawan ang iyong ginawa *</label>
          <textarea
            value={text}
            onChange={e => setText(e.target.value)}
            rows={4}
            placeholder="Halimbawa: Nag-encode ako ng 150 produkto sa Google Sheets template na ibinigay. Naka-attach ang link sa completed spreadsheet..."
            className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm resize-none mb-1"
          />
          <p className={`text-[10px] mb-4 ${text.length < 20 ? 'text-red-400' : 'text-gray-400'}`}>
            {text.length}/20 minimum na characters {text.length < 20 && '— kailangan pa ng ' + (20 - text.length)}
          </p>

          {/* File upload */}
          <label className="text-xs font-medium text-gray-700 mb-1.5 block">Mag-attach ng Proof (Highly Recommended)</label>
          {!file ? (
            <label className="w-full flex flex-col items-center gap-2 p-4 border-2 border-dashed border-gray-200 rounded-xl cursor-pointer hover:border-[#1B4F8A]/30 transition-colors mb-4">
              <Upload size={20} className="text-gray-400" />
              <span className="text-xs text-gray-500">Mag-upload ng Larawan o File</span>
              <span className="text-[10px] text-gray-400">JPG, PNG, PDF, DOCX (max 10MB)</span>
              <input type="file" accept=".jpg,.jpeg,.png,.webp,.pdf,.docx,.txt" onChange={handleFileChange} className="hidden" />
            </label>
          ) : (
            <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl mb-4">
              <div className="w-10 h-10 bg-[#1B4F8A]/10 rounded-lg flex items-center justify-center">
                {file.type.startsWith('image/') ? <Camera size={16} className="text-[#1B4F8A]" /> : <FileText size={16} className="text-[#1B4F8A]" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-gray-800 truncate">{file.name}</p>
                <p className="text-[10px] text-gray-400">{(file.size / 1024).toFixed(0)} KB</p>
              </div>
              <button onClick={() => setFile(null)} className="text-xs text-red-500 font-medium shrink-0">Alisin</button>
            </div>
          )}

          {/* Submit button */}
          <button
            onClick={handle}
            disabled={loading || !isValid}
            className="w-full py-3.5 bg-[#1B4F8A] text-white font-semibold rounded-xl min-h-[48px] flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            {loading ? 'Isinasumite...' : 'I-submit ang Trabaho'}
          </button>
          <button onClick={onClose} className="w-full py-2 text-gray-500 text-sm mt-2 min-h-[44px]">Bumalik</button>
        </div>
      </div>
    </>
  );
}
