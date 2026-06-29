import { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import { ArrowDownCircle, TrendingDown, CheckCircle, Briefcase, ChevronDown, Loader2 } from 'lucide-react';
import SplitVisualizer from '../components/SplitVisualizer';
import BottomNav from '../components/BottomNav';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';

function getDebtorId(): string {
  try { const p = localStorage.getItem('trabahobayad_profile'); if (p) return JSON.parse(p).id || ''; } catch {} return '';
}

const PAYMENT_METHODS = ['GCash', 'Maya (PayMaya)', 'SeaBank', 'GoTyme Bank', 'UnionBank', 'BDO', 'BPI', 'Landbank', 'Other Bank'];

interface Transaction { id: string; taskTitle: string; gross: number; debtShare: number; debtorShare: number; timestamp: string; }

export default function Wallet() {
  const debtorId = getDebtorId();

  // === STATE ===
  const [totalEarned, setTotalEarned] = useState(0);
  const [totalDebtPaid, setTotalDebtPaid] = useState(0);
  const [withdrawable, setWithdrawable] = useState(0);
  const [splitRatio, setSplitRatio] = useState(0.7);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  // Form
  const [paymentMethod, setPaymentMethod] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');
  const [withdrawing, setWithdrawing] = useState(false);
  const [withdrawResult, setWithdrawResult] = useState<'success' | null>(null);
  const [splitOpen, setSplitOpen] = useState(false);

  // PTP lock + withdraw amount
  const [ptpLocked, setPtpLocked] = useState(false);
  const [ptpLockMsg, setPtpLockMsg] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState('');

  // === FETCH ON MOUNT ===
  useEffect(() => {
    if (!debtorId) return;
    fetch(`${API_BASE}/api/applications/state/${debtorId}`)
      .then(r => r.json())
      .then(data => {
        console.log('[Wallet] Fetched state for ' + debtorId + ':', data);
        setTotalEarned(data.totalGrossEarned || 0);
        setTotalDebtPaid(data.totalPaidToDebt || 0);
        setWithdrawable(data.withdrawableBalance || 0);
        setSplitRatio(data.splitRatio || 0.7);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [debtorId]);

  // === SOCKET.IO — THE KEY FIX ===
  useEffect(() => {
    if (!debtorId) return;
    console.log('[Wallet] Connecting socket, will join room: debtor_' + debtorId);
    const socket = io(API_BASE, { transports: ['websocket', 'polling'] });

    socket.on('connect', () => {
      console.log('[Wallet] Socket connected! ID:', socket.id);
      socket.emit('join:debtor', debtorId);
    });

    // THIS IS THE CRITICAL HANDLER — updates state directly
    socket.on('balance_update', (data) => {
      console.log('[Wallet] ✅ balance_update EVENT RECEIVED:', data);

      // Extract values (handle both camelCase and snake_case)
      const gross = data.grossAmount || data.gross || 0;
      const debtPaid = data.debtPaid || data.debt_paid || 0;
      const debtorEarned = data.debtorEarned || data.debtor_earned || 0;
      const newWithdrawable = data.newWithdrawable || data.new_withdrawable || 0;
      const totalPaidFromServer = data.totalPaid || 0;
      const totalEarnedFromServer = data.totalGrossEarned || 0;
      const taskTitle = data.taskTitle || data.task_title || 'Task';
      const sr = data.splitRatio || 0.7;

      // DIRECT STATE UPDATES — no refs, no animations, just set the values
      if (totalEarnedFromServer > 0) {
        setTotalEarned(totalEarnedFromServer);
      } else {
        setTotalEarned(prev => prev + gross);
      }
      if (totalPaidFromServer > 0) {
        setTotalDebtPaid(totalPaidFromServer);
      } else {
        setTotalDebtPaid(prev => prev + debtPaid);
      }
      setWithdrawable(newWithdrawable);
      setSplitRatio(sr);

      // Add transaction to top
      setTransactions(prev => [{
        id: `tx-${Date.now()}`,
        taskTitle,
        gross,
        debtShare: debtPaid,
        debtorShare: debtorEarned,
        timestamp: new Date().toISOString(),
      }, ...prev]);

      // Toast
      setToast(`Magaling! ₱${debtPaid} sa utang, ₱${debtorEarned} sa wallet mo.`);
    });

    // Listen for withdrawal updates (from other tabs or real-time sync)
    socket.on('withdrawal_update', (data) => {
      console.log('[Wallet] withdrawal_update received:', data);
      setWithdrawable(data.newWithdrawable ?? 0);
    });

    socket.on('disconnect', () => console.log('[Wallet] Socket disconnected'));
    socket.on('connect_error', (err) => console.log('[Wallet] Socket error:', err.message));

    return () => { socket.disconnect(); };
  }, [debtorId]); // Reconnect if debtorId changes

  // Toast dismiss
  useEffect(() => { if (toast) { const t = setTimeout(() => setToast(null), 6000); return () => clearTimeout(t); } }, [toast]);

  // Check PTP lock status
  useEffect(() => {
    if (!debtorId) return;
    fetch(`${API_BASE}/api/ptp/${debtorId}/active`).then(r => r.json()).then(data => {
      if (data.withdrawalLocked) {
        setPtpLocked(true);
        setPtpLockMsg(`Kumpletuhin muna ang PTP mo (₱${data.remaining?.toLocaleString('en-PH')} pa ang kulang) bago mag-withdraw.`);
      } else {
        setPtpLocked(false);
      }
    }).catch(() => {});
  }, [debtorId, withdrawable]);

  // === HELPERS ===
  const formatPeso = (n: number) => `₱${n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const canWithdraw = withdrawable >= 100 && paymentMethod && accountNumber && accountName && !ptpLocked && (Number(withdrawAmount) >= 100 || !withdrawAmount);

  const handleWithdraw = async () => {
    const amt = Number(withdrawAmount) || withdrawable;
    if (amt < 100 || amt > withdrawable || ptpLocked) return;
    setWithdrawing(true);
    setWithdrawResult(null);
    try {
      const res = await fetch(`${API_BASE}/api/wallet/withdraw`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ debtorId, amount: amt }) });
      const data = await res.json();
      if (data.error === 'ptp_not_met') {
        setPtpLocked(true);
        setPtpLockMsg(data.message);
        setToast(data.message);
      } else if (data.success) {
        // Update withdrawable balance to the new value from backend
        setWithdrawable(data.newBalance);
        setWithdrawResult('success');
        // Clear ALL form fields after successful withdrawal
        setWithdrawAmount('');
        setPaymentMethod('');
        setAccountNumber('');
        setAccountName('');
        setToast(`Matagumpay! ₱${amt.toLocaleString('en-PH')} na-withdraw sa iyong account.`);
      }
    } catch { /* */ }
    setWithdrawing(false);
  };

  const handleSplitChange = async (r: number) => {
    setSplitRatio(r);
    try {
      await fetch(`${API_BASE}/api/debtors/${debtorId}/split-ratio`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ splitRatio: r }) });
      setToast(`Na-update ang iyong split sa ${Math.round(r*100)}/${Math.round((1-r)*100)}. Magiging epekto ito sa susunod na kita mo.`);
    } catch {}
  };

  // Redirect if not registered (AFTER all hooks to respect React rules)
  if (!debtorId) {
    window.location.href = '/onboard';
    return null;
  }

  // === LOADING ===
  if (loading) return <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center"><Loader2 className="animate-spin text-[#1B4F8A]" size={32} /></div>;

  // === RENDER ===
  return (
    <div className="min-h-screen bg-[#F8FAFC] font-inter pb-20">
      {toast && <div className="fixed top-4 left-4 right-4 z-50 max-w-md mx-auto animate-[slideDown_0.3s_ease-out]"><div className="bg-[#1D9E75] text-white px-4 py-3 rounded-2xl shadow-lg text-sm font-medium text-center">{toast}</div></div>}

      <header className="bg-white sticky top-0 z-10 px-4 pt-4 pb-3 border-b border-[#E5E7EB]">
        <div className="max-w-md mx-auto">
          <h1 className="text-[20px] font-bold text-[#1B4F8A]">Wallet</h1>
          <p className="text-[13px] text-gray-500 mt-0.5">Ang iyong mga kita at bayad</p>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 py-4 space-y-4">
        {/* CARD 1: Total Gross Received */}
        <div className="bg-white rounded-xl shadow-sm p-4">
          <p className="text-xs text-gray-500 mb-1">Kabuuang Natanggap (Gross)</p>
          <p className={`text-2xl font-extrabold ${totalEarned > 0 ? 'text-gray-900' : 'text-gray-300'}`}>{formatPeso(totalEarned)}</p>
        </div>

        {/* CARD 2: Debt Share — GREEN — recalculates with splitRatio */}
        <div className="bg-white rounded-xl shadow-sm p-4 flex items-center gap-3">
          <div className="w-10 h-10 bg-[#1D9E75]/10 rounded-xl flex items-center justify-center"><TrendingDown size={20} className="text-[#1D9E75]" /></div>
          <div>
            <p className="text-xs text-gray-500">Napunta sa Utang ({Math.round(splitRatio * 100)}%)</p>
            <p className={`text-base font-bold transition-all ${totalDebtPaid > 0 ? 'text-[#1D9E75]' : 'text-gray-300'}`}>{formatPeso(totalDebtPaid)}</p>
          </div>
        </div>

        {/* CARD 3: Withdrawable — AMBER — recalculates with splitRatio */}
        <div className="bg-[#E8A020]/5 border border-[#E8A020]/20 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-[#E8A020] font-medium">Pwedeng I-withdraw ({Math.round((1 - splitRatio) * 100)}%)</p>
              <p className={`text-2xl font-extrabold transition-all ${withdrawable > 0 ? 'text-[#E8A020]' : 'text-gray-300'}`}>{formatPeso(withdrawable)}</p>
            </div>
            <ArrowDownCircle size={24} className="text-[#E8A020]" />
          </div>
        </div>

        {/* Split bar for latest tx */}
        {transactions.length > 0 && (
          <div className="bg-white rounded-2xl shadow-sm p-4">
            <p className="text-xs text-gray-500 mb-2">Huling Split</p>
            <SplitVisualizer grossAmount={transactions[0].gross} debtShare={transactions[0].debtShare} debtorShare={transactions[0].debtorShare} splitRatio={splitRatio} />
          </div>
        )}

        {/* Withdrawal Form */}
        <div className="border-t border-[#E5E7EB] pt-4 mt-1">
          <p className="text-[14px] font-semibold text-gray-700 mb-3">Mag-withdraw</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm p-4 space-y-3">
          <select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm min-h-[44px]"><option value="">Piliin ang paraan</option>{PAYMENT_METHODS.map(m => <option key={m} value={m}>{m}</option>)}</select>
          <div>
            <label className="text-xs font-medium text-gray-600 mb-1 block">Magkano ang i-withdraw? (₱)</label>
            <input type="number" min={100} max={withdrawable} value={withdrawAmount} onChange={e => setWithdrawAmount(e.target.value)} placeholder={`Max: ₱${withdrawable.toLocaleString('en-PH')}`} className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm min-h-[44px]" />
            {Number(withdrawAmount) > withdrawable && <p className="text-[10px] text-red-500 mt-1">Hindi pwedeng lumampas sa balance</p>}
          </div>
          <input type="tel" placeholder="Account number" value={accountNumber} onChange={e => setAccountNumber(e.target.value.replace(/\D/g,''))} className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm min-h-[44px]" />
          <input type="text" placeholder="Pangalan sa account" value={accountName} onChange={e => setAccountName(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm min-h-[44px]" />
          {ptpLocked && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3">
              <p className="text-[11px] text-red-600 font-medium">{ptpLockMsg}</p>
            </div>
          )}
          <button onClick={handleWithdraw} disabled={!canWithdraw || withdrawing || ptpLocked} className={`w-full flex items-center justify-center gap-2 py-3.5 rounded-xl font-semibold text-sm min-h-[48px] ${(canWithdraw && !ptpLocked) ? 'bg-[#1B4F8A] text-white' : 'bg-gray-200 text-gray-400 cursor-not-allowed'}`}>{withdrawing ? <Loader2 size={16} className="animate-spin" /> : <ArrowDownCircle size={16} />} {ptpLocked ? 'Naka-lock — PTP muna' : 'I-Withdraw'}</button>
          {withdrawResult === 'success' && <div className="flex items-center gap-2 text-[#1D9E75] text-xs font-medium bg-[#1D9E75]/10 p-3 rounded-xl"><CheckCircle size={14} /> Matagumpay!</div>}
        </div>

        {/* Explainer */}
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          <button onClick={() => setSplitOpen(!splitOpen)} className="w-full flex items-center justify-between px-5 py-4 min-h-[44px]"><span className="text-sm font-semibold text-gray-700">Paano gumagana ang split?</span><ChevronDown size={18} className={`text-gray-400 transition-transform ${splitOpen ? 'rotate-180' : ''}`} /></button>
          {splitOpen && <div className="px-5 pb-4 text-xs text-gray-600 space-y-2 border-t border-gray-100 pt-3"><p>Kapag kumita ka, awtomatikong hinahati:</p><div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-[#1B4F8A]" /><strong>{Math.round(splitRatio*100)}%</strong> sa utang</div><div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-[#E8A020]" /><strong>{Math.round((1-splitRatio)*100)}%</strong> para sa iyo</div></div>}
        </div>

        {/* Split Toggle */}
        <div className="bg-white rounded-2xl shadow-sm p-5">
          <p className="text-sm font-semibold text-gray-700 mb-3">Paghahati ng Kita</p>
          <div className="flex gap-2">
            <button onClick={() => handleSplitChange(0.7)} className={`flex-1 py-3 rounded-xl text-sm font-semibold min-h-[44px] ${splitRatio===0.7?'bg-[#1B4F8A] text-white':'bg-gray-100 text-gray-600'}`}>70/30</button>
            <button onClick={() => handleSplitChange(0.8)} className={`flex-1 py-3 rounded-xl text-sm font-semibold min-h-[44px] ${splitRatio===0.8?'bg-[#1B4F8A] text-white':'bg-gray-100 text-gray-600'}`}>80/20</button>
          </div>
          <p className="text-[10px] text-gray-400 mt-2 leading-relaxed">Ang pagbabago ng split ay magiging epekto sa iyong SUSUNOD na kita — hindi retroactive ang pagbabago.</p>
        </div>

        {/* Transaction History */}
        <div>
          <h2 className="text-sm font-semibold text-gray-700 mb-3">Kasaysayan ng Transaksyon</h2>
          {transactions.length === 0 ? (
            <div className="bg-white rounded-2xl shadow-sm p-8 flex flex-col items-center text-center"><Briefcase size={32} className="text-gray-300 mb-3" /><p className="text-sm text-gray-400">Wala pang transaksyon. Kumpletuhin ang isang gig para magsimula.</p></div>
          ) : (
            <div className="space-y-2">{transactions.map((tx,i) => (
              <div key={tx.id} className={`bg-white rounded-2xl shadow-sm p-4 ${i===0?'ring-2 ring-[#1D9E75]/30':''}`}>
                <div className="flex justify-between items-start mb-2">
                  <div><p className="text-xs font-semibold text-gray-800">{tx.taskTitle}</p><p className="text-[10px] text-gray-400">{new Date(tx.timestamp).toLocaleString()}</p></div>
                  <p className="text-xs font-bold text-gray-900">₱{tx.gross.toLocaleString('en-PH')}</p>
                </div>
                <SplitVisualizer grossAmount={tx.gross} debtShare={tx.debtShare} debtorShare={tx.debtorShare} splitRatio={splitRatio} />
              </div>
            ))}</div>
          )}
        </div>
      </main>
      <BottomNav />
    </div>
  );
}
