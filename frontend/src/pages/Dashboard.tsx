import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { io, Socket } from 'socket.io-client';
import { TrendingUp, Calendar, Shield, Loader2, Briefcase, Wallet, ArrowDownCircle, ArrowUpCircle, Target, CheckCircle } from 'lucide-react';
import DebtGauge from '../components/DebtGauge';
import AIFinancialPlanner from '../components/AIFinancialPlanner';
import NotificationBell from '../components/NotificationBell';
import BottomNav from '../components/BottomNav';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';

function getDebtorId(): string {
  try { const p = localStorage.getItem('trabahobayad_profile'); return p ? (JSON.parse(p).id || '') : ''; } catch { return ''; }
}

function getDebtorName(): string {
  try { const p = localStorage.getItem('trabahobayad_profile'); return p ? (JSON.parse(p).fullName || 'Ka-TrabahoBayad') : 'Ka-TrabahoBayad'; } catch { return 'Ka-TrabahoBayad'; }
}

function getOriginalDebt(): number {
  try { const p = localStorage.getItem('trabahobayad_profile'); return p ? (JSON.parse(p).debtAmount || 0) : 0; } catch { return 0; }
}

export default function Dashboard() {
  const navigate = useNavigate();
  const debtorId = getDebtorId();
  const debtorName = getDebtorName();
  const originalDebt = getOriginalDebt();

  // Core state
  const [currentBalance, setCurrentBalance] = useState(originalDebt);
  const [prevBalance, setPrevBalance] = useState<number | undefined>(undefined);
  const [totalEarned, setTotalEarned] = useState(0);
  const [totalPaid, setTotalPaid] = useState(0);
  const [totalWithdrawn, setTotalWithdrawn] = useState(0);
  const [withdrawable, setWithdrawable] = useState(0);
  const [holidayActive, setHolidayActive] = useState(false);
  const [holidayDays, setHolidayDays] = useState(0);
  const [hasEarnings, setHasEarnings] = useState(false);
  const [splitRatio, setSplitRatio] = useState(0.7);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  // Refs to avoid stale closures in socket handler
  const balanceRef = useRef(originalDebt);

  // Fetch initial data from backend
  const fetchDashboard = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/applications/state/${debtorId}`);
      const data = await res.json();
      const bal = data.currentBalance ?? originalDebt;
      setCurrentBalance(bal);
      setTotalEarned(data.totalGrossEarned || 0);
      setTotalPaid(data.totalPaidToDebt || 0);
      setTotalWithdrawn(data.totalWithdrawn || 0);
      setWithdrawable(data.withdrawableBalance || 0);
      setSplitRatio(data.splitRatio || 0.7);
      setHolidayActive(data.holidayActive || false);
      setHolidayDays(data.holidayDays || 0);
      setHasEarnings((data.totalGrossEarned || 0) > 0);
      balanceRef.current = bal;
    } catch { /* */ }
    setLoading(false);
  }, [debtorId, originalDebt]);

  useEffect(() => { fetchDashboard(); }, [fetchDashboard]);

  // Socket.io — real-time balance updates
  useEffect(() => {
    const socket = io(API_BASE, { transports: ['websocket', 'polling'] });

    socket.on('connect', () => {
      console.log('[Dashboard] Socket connected, joining debtor_' + debtorId);
      socket.emit('join:debtor', debtorId);
    });

    socket.on('balance_update', (data: {
      new_debt_balance?: number; newDebtBalance?: number;
      debt_paid?: number; debtPaid?: number;
      debtor_earned?: number; debtorEarned?: number;
      gross?: number; grossAmount?: number;
      task_title?: string; taskTitle?: string;
      holidayActive?: boolean;
      splitRatio?: number;
    }) => {
      console.log('[Dashboard] balance_update received:', data);

      // Normalize
      const newDebtBalance = data.new_debt_balance ?? data.newDebtBalance ?? 0;
      const debtPaid = data.debt_paid ?? data.debtPaid ?? 0;
      const gross = data.gross ?? data.grossAmount ?? 0;
      const holiday = data.holidayActive ?? false;

      // A) Update debt balance with animation
      setPrevBalance(balanceRef.current);
      setCurrentBalance(newDebtBalance);
      balanceRef.current = newDebtBalance;

      // D) Update "Naibayad" metric
      setTotalPaid(prev => prev + debtPaid);

      // G) Update "Kinita" metric
      setTotalEarned(prev => prev + gross);

      // E) Show Collection Holiday badge
      setHolidayActive(holiday);
      if (holiday) setHolidayDays(30);

      // Mark that we have earnings now
      setHasEarnings(true);

      // Toast
      setToast(`Magaling! ₱${debtPaid.toLocaleString('en-PH')} na ang nabayaran sa iyong utang!`);

      // Re-fetch to confirm
      setTimeout(() => fetchDashboard(), 1000);
    });

    // Listen for withdrawal events to update "Withdrawn" metric in real-time
    socket.on('withdrawal_update', (data: { newWithdrawable: number; totalWithdrawn: number; amountWithdrawn: number }) => {
      console.log('[Dashboard] withdrawal_update received:', data);
      setWithdrawable(data.newWithdrawable ?? 0);
      setTotalWithdrawn(data.totalWithdrawn ?? 0);
    });

    return () => { socket.disconnect(); };
  }, [debtorId, fetchDashboard]);

  // Toast auto-dismiss
  useEffect(() => { if (toast) { const t = setTimeout(() => setToast(null), 6000); return () => clearTimeout(t); } }, [toast]);

  const formatPeso = (n: number) => `₱${n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  // F) Payoff estimate
  const payoffEstimate = hasEarnings && totalEarned > 0 && currentBalance > 0
    ? (() => { const dailyRate = totalEarned / 30; const days = Math.ceil(currentBalance / (dailyRate * splitRatio)); return { months: Math.floor(days / 30), days: days % 30 }; })()
    : null;

  if (loading) return <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center"><Loader2 className="animate-spin text-[#1B4F8A]" size={32} /></div>;

  return (
    <div className="min-h-screen bg-[#F8FAFC] font-inter pb-20">
      {/* Toast — bottom of screen */}
      {toast && (
        <div className="fixed bottom-24 left-4 right-4 z-50 max-w-md mx-auto animate-[slideUp_0.3s_ease-out]">
          <div className="bg-[#1D9E75] text-white px-4 py-3 rounded-2xl shadow-lg text-sm font-medium text-center">{toast}</div>
        </div>
      )}

      {/* Header */}
      <header className="bg-[#1B4F8A] px-4 pt-6 pb-5">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div>
            <p className="text-white/70 text-sm">Magandang araw!</p>
            <h1 className="text-white text-xl font-bold">{debtorName}</h1>
          </div>
          <NotificationBell />
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-3 space-y-3">
        {/* Collection Holiday Badge — below header, normal flow */}
        {holidayActive && (
          <div className="flex items-center gap-3 bg-[#1D9E75]/10 border border-[#1D9E75]/30 rounded-2xl px-4 py-3">
            <Shield size={20} className="text-[#1D9E75] flex-shrink-0" />
            <div>
              <p className="text-sm font-semibold text-[#1D9E75]">Collection Holiday Active</p>
              <p className="text-xs text-[#1D9E75]/70">{holidayDays} araw na natitira</p>
            </div>
          </div>
        )}

        {/* Debt Gauge Card — animates smoothly via DebtGauge component */}
        <div className="bg-white rounded-xl shadow-sm p-5">
          <div className="flex justify-center">
            <DebtGauge
              currentBalance={currentBalance}
              originalDebt={originalDebt}
              previousBalance={prevBalance}
            />
          </div>
          {!hasEarnings && originalDebt > 0 && (
            <p className="text-center text-sm text-gray-400 mt-4">Simulan ang iyong unang gig para makita ang iyong progreso.</p>
          )}
        </div>

        {/* Payoff Estimate */}
        {payoffEstimate && (
          <div className="bg-white rounded-xl shadow-sm p-4 flex items-center gap-3">
            <div className="w-10 h-10 bg-[#E8A020]/10 rounded-xl flex items-center justify-center"><Calendar size={20} className="text-[#E8A020]" /></div>
            <div>
              <p className="text-xs text-gray-500">Tatanggapin pang bayad sa:</p>
              <p className="text-base font-bold text-[#1B4F8A]">{payoffEstimate.months} buwan, {payoffEstimate.days} araw</p>
            </div>
          </div>
        )}

        {/* Monthly Metrics */}
        <div className="grid grid-cols-3 gap-3">
          <MetricCard label="Kinita" value={formatPeso(totalEarned)} icon={<TrendingUp size={16} className="text-[#1D9E75]" />} iconBg="bg-[#1D9E75]/10" isEmpty={totalEarned === 0} />
          <MetricCard label="Naibayad" value={formatPeso(totalPaid)} icon={<ArrowDownCircle size={16} className="text-[#1B4F8A]" />} iconBg="bg-[#1B4F8A]/10" isEmpty={totalPaid === 0} />
          <MetricCard label="Withdrawn" value={formatPeso(totalWithdrawn)} icon={<ArrowUpCircle size={16} className="text-[#E8A020]" />} iconBg="bg-[#E8A020]/10" isEmpty={totalWithdrawn === 0} />
        </div>

        {/* Monthly Payment Progress */}
        <MonthlyPaymentCard debtorId={debtorId} />

        {/* Promise to Pay Button */}
        <PtpCommitButton debtorId={debtorId} />

        {/* AI Financial Planner */}
        <AIFinancialPlanner debtorId={debtorId} withdrawable={withdrawable} hasEarnings={hasEarnings} />

        {/* Quick Actions */}
        <div className="grid grid-cols-2 gap-3">
          <button onClick={() => navigate('/gigs')} className="bg-white rounded-xl shadow-sm p-4 flex flex-col items-center gap-2 hover:shadow-md transition-shadow min-h-[44px]">
            <div className="w-10 h-10 rounded-full bg-[#1B4F8A]/10 flex items-center justify-center"><Briefcase size={20} className="text-[#1B4F8A]" /></div>
            <div className="text-center">
              <p className="text-sm font-semibold text-[#1B4F8A]">Mga Gig</p>
              <p className="text-[11px] text-gray-400 mt-0.5">Humanap ng trabaho</p>
            </div>
          </button>
          <button onClick={() => navigate('/wallet')} className="bg-white rounded-xl shadow-sm p-4 flex flex-col items-center gap-2 hover:shadow-md transition-shadow min-h-[44px]">
            <div className="w-10 h-10 rounded-full bg-[#E8A020]/10 flex items-center justify-center"><Wallet size={20} className="text-[#E8A020]" /></div>
            <div className="text-center">
              <p className="text-sm font-semibold text-[#1B4F8A]">Wallet</p>
              <p className="text-[11px] text-gray-400 mt-0.5">Mag-withdraw</p>
            </div>
          </button>
        </div>
      </main>

      <BottomNav />
    </div>
  );
}

function MetricCard({ label, value, icon, iconBg, isEmpty }: { label: string; value: string; icon: React.ReactNode; iconBg?: string; isEmpty: boolean }) {
  return (
    <div className="bg-white rounded-xl shadow-sm p-3 text-center">
      <div className="flex justify-center mb-1.5">
        <div className={`w-8 h-8 rounded-full flex items-center justify-center ${iconBg || 'bg-gray-100'}`}>{icon}</div>
      </div>
      <p className="text-[10px] text-gray-500">{label}</p>
      <p className={`text-xs font-bold mt-0.5 ${isEmpty ? 'text-gray-300' : 'text-gray-800'}`}>{value}</p>
    </div>
  );
}

// =============================================================================
// Monthly Payment / OB Arrangement Card
// =============================================================================
function MonthlyPaymentCard({ debtorId }: { debtorId: string }) {
  const [data, setData] = useState<{ progress: any; target: number; paidSoFar: number; earnedSoFar: number; remaining: number; onTrack: boolean; daysUntilDue: number; percentage: number; currentMonth: string } | null>(null);
  const [arrangement, setArrangement] = useState<{ monthlyTarget: number; totalMonths: number } | null>(null);
  const [debtTotal, setDebtTotal] = useState(0);

  useEffect(() => {
    if (!debtorId) return;
    fetch(`${API_BASE}/api/arrangements/${debtorId}/progress`).then(r => r.json()).then(d => { if (d.progress) setData(d); }).catch(() => {});
    fetch(`${API_BASE}/api/arrangements/${debtorId}`).then(r => r.json()).then(d => { if (d.arrangement) setArrangement(d.arrangement); }).catch(() => {});
    // Get debt total from profile
    try { const p = localStorage.getItem('trabahobayad_profile'); if (p) setDebtTotal(JSON.parse(p).debtAmount || 0); } catch {}
  }, [debtorId]);

  if (!data || !arrangement) return null;

  const formatPeso = (n: number) => `₱${n.toLocaleString('en-PH', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
  const monthNames: Record<string, string> = { '01': 'Enero', '02': 'Pebrero', '03': 'Marso', '04': 'Abril', '05': 'Mayo', '06': 'Hunyo', '07': 'Hulyo', '08': 'Agosto', '09': 'Setyembre', '10': 'Oktubre', '11': 'Nobyembre', '12': 'Disyembre' };
  const [year, month] = (data.currentMonth || '2025-06').split('-');
  const monthLabel = `${monthNames[month] || month} ${year}`;

  const remainingMonths = arrangement.monthlyTarget > 0 ? Math.ceil((debtTotal - data.paidSoFar) / arrangement.monthlyTarget) : 0;
  const splitRatio = 0.7;
  const gigNeeded = data.remaining > 0 ? Math.ceil(data.remaining / splitRatio) : 0;

  // Status
  let statusBadge = { label: 'Kailangan pang kumita', color: 'bg-[#1B4F8A]/10 text-[#1B4F8A]' };
  if (data.percentage >= 100) statusBadge = { label: 'Natupad ✓', color: 'bg-[#1D9E75]/10 text-[#1D9E75]' };
  else if (data.percentage >= 70) statusBadge = { label: 'Malapit na', color: 'bg-[#E8A020]/10 text-[#E8A020]' };
  else if (data.daysUntilDue <= 0 && data.percentage < 100) statusBadge = { label: 'Overdue', color: 'bg-red-50 text-red-600' };

  const barColor = data.percentage >= 100 ? 'bg-[#1D9E75]' : data.percentage >= 70 ? 'bg-[#E8A020]' : 'bg-[#1B4F8A]';

  return (
    <div className="bg-white rounded-xl shadow-sm p-4">
      <div className="flex items-center justify-between mb-1">
        <p className="text-[14px] font-semibold text-gray-700">Monthly na Bayad sa Utang</p>
        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${statusBadge.color}`}>{statusBadge.label}</span>
      </div>
      <p className="text-[10px] text-gray-400 mb-3">Base sa iyong kasunduan sa ahensya · {monthLabel}</p>

      {/* Top 3 stats */}
      <div className="grid grid-cols-3 gap-2 mb-3">
        <div className="bg-gray-50 rounded-lg p-2 text-center">
          <p className="text-[9px] text-gray-500">Original OB</p>
          <p className="text-xs font-bold text-gray-800">{formatPeso(debtTotal)}</p>
        </div>
        <div className="bg-gray-50 rounded-lg p-2 text-center">
          <p className="text-[9px] text-gray-500">Monthly Target</p>
          <p className="text-xs font-bold text-[#1B4F8A]">{formatPeso(arrangement.monthlyTarget)}</p>
        </div>
        <div className="bg-gray-50 rounded-lg p-2 text-center">
          <p className="text-[9px] text-gray-500">Natitirang Buwan</p>
          <p className="text-xs font-bold text-gray-800">{remainingMonths}</p>
        </div>
      </div>

      {/* Progress bar */}
      <div className="relative w-full h-3 bg-gray-100 rounded-full overflow-hidden mb-1">
        <div className={`h-full rounded-full transition-all duration-500 ${barColor}`} style={{ width: `${Math.min(100, data.percentage)}%` }} />
      </div>
      <p className="text-[10px] text-gray-600 mb-2">
        {formatPeso(data.paidSoFar)} ng {formatPeso(data.target)} ang nabayad ngayong buwan
      </p>

      {/* Quick calc */}
      {data.remaining > 0 && (
        <div className="bg-[#1B4F8A]/5 rounded-lg p-2 mt-2">
          <p className="text-[10px] text-[#1B4F8A] leading-relaxed">
            Para maabot ang target, kumita ka pa ng <strong>{formatPeso(gigNeeded)}</strong> sa gigs ({Math.round(splitRatio * 100)}% ang mapupunta sa utang)
          </p>
        </div>
      )}

      {/* Motivational */}
      <p className="text-[10px] text-gray-500 mt-2">
        {data.percentage >= 100
          ? 'Naabot mo na ang target! Salamat sa pagsisikap mo.'
          : data.onTrack
          ? 'Tuloy-tuloy lang — malapit ka na!'
          : `${data.daysUntilDue} araw na lang. Mag-apply ng gig para mapunan ang kulang.`}
      </p>
    </div>
  );
}

// =============================================================================
// PTP (Promise to Pay) — Required Commitment Card + Modal
// Shows existing PTP as reference, allows new commitment
// =============================================================================
function PtpCommitButton({ debtorId }: { debtorId: string }) {
  const [showModal, setShowModal] = useState(false);
  const [promiseDate, setPromiseDate] = useState('');
  const [promiseAmount, setPromiseAmount] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [activePtp, setActivePtp] = useState<{ promiseDate: string; promiseAmount: number; status: string; notes: string } | null>(null);

  const [ptpProgress, setPtpProgress] = useState(0);
  const [ptpRemaining, setPtpRemaining] = useState(0);

  // Fetch existing active PTP on mount — use the /active endpoint for progress data
  useEffect(() => {
    if (!debtorId) return;
    fetch(`${API_BASE}/api/ptp/${debtorId}/active`)
      .then(r => r.json())
      .then(data => {
        if (data.activePtp) {
          setActivePtp(data.activePtp);
          setPtpProgress(data.progress || 0);
          setPtpRemaining(data.remaining || 0);
        } else if (data.lastKeptPtp) {
          setActivePtp({ ...data.lastKeptPtp, status: 'kept' });
          setPtpProgress(100);
          setPtpRemaining(0);
        }
      }).catch(() => {});
  }, [debtorId, success]);

  const handleSubmit = async () => {
    if (!promiseDate || !promiseAmount) return;
    setSubmitting(true);
    try {
      await fetch(`${API_BASE}/api/ptp`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ debtorId, promiseDate, promiseAmount: Number(promiseAmount), channel: 'app', notes: note }),
      });
      setSuccess(true);
      setActivePtp({ promiseDate, promiseAmount: Number(promiseAmount), status: 'pending', notes: note });
      setTimeout(() => { setShowModal(false); setSuccess(false); setPromiseDate(''); setPromiseAmount(''); setNote(''); }, 2000);
    } catch {}
    setSubmitting(false);
  };

  const formatPeso = (n: number) => `₱${n.toLocaleString('en-PH', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

  // Calculate days until due for active PTP
  const daysUntilDue = activePtp ? Math.ceil((new Date(activePtp.promiseDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)) : 0;
  const isOverdue = daysUntilDue < 0;
  const isUrgent = daysUntilDue <= 5 && daysUntilDue >= 0;

  return (
    <>
      {/* Active PTP Reference Card */}
      {activePtp && (
        <div className={`bg-white rounded-xl shadow-sm p-4 border-l-4 ${activePtp.status === 'kept' ? 'border-l-[#1D9E75]' : isOverdue ? 'border-l-red-500' : isUrgent ? 'border-l-[#E8A020]' : 'border-l-[#1B4F8A]'}`}>
          <div className="flex items-center justify-between mb-2">
            <p className="text-[13px] font-semibold text-gray-700">PTP Monitoring</p>
            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${activePtp.status === 'kept' ? 'bg-[#1D9E75]/10 text-[#1D9E75]' : isOverdue ? 'bg-red-50 text-red-600' : isUrgent ? 'bg-[#E8A020]/10 text-[#E8A020]' : 'bg-[#1B4F8A]/10 text-[#1B4F8A]'}`}>
              {activePtp.status === 'kept' ? 'Natupad ✓' : isOverdue ? 'Overdue' : `${daysUntilDue} araw bago due`}
            </span>
          </div>

          {/* Progress bar */}
          <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden mb-2">
            <div className={`h-full rounded-full transition-all duration-500 ${ptpProgress >= 100 ? 'bg-[#1D9E75]' : ptpProgress >= 50 ? 'bg-[#1B4F8A]' : 'bg-[#E8A020]'}`} style={{ width: `${Math.min(100, ptpProgress)}%` }} />
          </div>

          <div className="flex items-center justify-between mb-2">
            <div>
              <p className="text-xs text-gray-500">Nabayad na</p>
              <p className="text-base font-extrabold text-[#1D9E75]">{formatPeso((activePtp as any).actualPaid || 0)}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-gray-500">Target PTP</p>
              <p className="text-base font-extrabold text-[#1B4F8A]">{formatPeso(activePtp.promiseAmount)}</p>
            </div>
          </div>

          <p className="text-[10px] text-gray-600 mb-1">{ptpProgress}% ng PTP ang nabayad na</p>

          {ptpRemaining > 0 && activePtp.status !== 'kept' && (
            <p className="text-[10px] text-[#E8A020] font-medium">₱{ptpRemaining.toLocaleString('en-PH')} pa ang kulang. Kumita pa sa gig para maabot!</p>
          )}

          {activePtp.status === 'kept' && (
            <div className="bg-[#1D9E75]/10 rounded-lg p-2 mt-2">
              <p className="text-[10px] text-[#1D9E75] font-semibold">Natupad mo na ang PTP mo! Pwede ka nang mag-withdraw sa wallet. 🎉</p>
            </div>
          )}

          {activePtp.notes && <p className="text-[10px] text-gray-400 mt-1 italic">Plano: {activePtp.notes}</p>}
          <p className="text-[10px] text-gray-400 mt-1">Due: {new Date(activePtp.promiseDate).toLocaleDateString('fil-PH', { month: 'short', day: 'numeric', year: 'numeric' })}</p>
        </div>
      )}

      {/* Commit Button — if no active PTP, this is the primary CTA */}
      {!activePtp && (
        <div className="bg-[#1B4F8A]/5 border border-[#1B4F8A]/20 rounded-xl p-4 text-center">
          <p className="text-xs text-[#1B4F8A] font-medium mb-2">Kailangan mong mag-commit sa isang payment date</p>
          <button onClick={() => setShowModal(true)} className="px-5 py-2.5 bg-[#1B4F8A] text-white text-sm font-semibold rounded-xl min-h-[40px]">
            <Target size={14} className="inline mr-1.5" />I-set ang Aking PTP
          </button>
        </div>
      )}

      {activePtp && (
        <button onClick={() => setShowModal(true)} className="w-full py-2 text-xs text-[#1B4F8A] font-medium hover:bg-[#1B4F8A]/5 rounded-xl transition-colors min-h-[36px]">
          Mag-update ng Pangako →
        </button>
      )}

      {/* Modal */}
      {showModal && (
        <>
          <div className="fixed inset-0 bg-black/40 z-[60]" onClick={() => setShowModal(false)} />
          <div className="fixed bottom-16 left-0 right-0 z-[60] animate-[slideUp_0.3s_ease-out] md:bottom-0 md:inset-0 md:flex md:items-center md:justify-center">
            <div className="bg-white rounded-t-3xl md:rounded-2xl shadow-2xl px-5 pt-4 pb-6 md:max-w-sm md:w-full">
              {success ? (
                <div className="text-center py-6">
                  <div className="w-12 h-12 bg-[#1D9E75]/10 rounded-full flex items-center justify-center mx-auto mb-3"><CheckCircle size={24} className="text-[#1D9E75]" /></div>
                  <p className="text-sm font-bold text-gray-900">Naka-log na ang PTP mo!</p>
                  <p className="text-xs text-gray-500 mt-1">Aabisuhan ka sa 15, 10, 5, at 1 araw bago mag-due.</p>
                </div>
              ) : (
                <>
                  <h2 className="text-base font-bold text-gray-900 mb-1">Promise to Pay (PTP)</h2>
                  <p className="text-xs text-gray-500 mb-4">I-commit ang iyong pangako — makikita ito ng agency at sa iyong dashboard bilang reference.</p>
                  <div className="space-y-3">
                    <div>
                      <label className="text-xs font-medium text-gray-600 mb-1 block">Kailan mo babayaran? *</label>
                      <input type="date" value={promiseDate} onChange={e => setPromiseDate(e.target.value)} min={new Date().toISOString().slice(0, 10)} className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm min-h-[44px]" />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-gray-600 mb-1 block">Magkano ang babayaran mo? (₱) *</label>
                      <input type="number" value={promiseAmount} onChange={e => setPromiseAmount(e.target.value)} placeholder="2500" className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm min-h-[44px]" />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-gray-600 mb-1 block">Plano mo para makabayad (required)</label>
                      <input type="text" value={note} onChange={e => setNote(e.target.value)} placeholder="Halimbawa: Kukumpleto ng 3 gig tasks" required className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm min-h-[44px]" />
                    </div>
                  </div>
                  <button onClick={handleSubmit} disabled={submitting || !promiseDate || !promiseAmount || !note} className="w-full mt-4 py-3 bg-[#1B4F8A] text-white font-semibold text-sm rounded-xl min-h-[44px] disabled:opacity-50">
                    {submitting ? 'Isinasave...' : 'I-commit ang Aking PTP'}
                  </button>
                  <button onClick={() => setShowModal(false)} className="w-full py-2 text-gray-500 text-xs mt-2">Bumalik</button>
                </>
              )}
            </div>
          </div>
        </>
      )}
    </>
  );
}
