import { useState } from 'react';
import { ChevronDown, RefreshCw, Loader2, PiggyBank, Sparkles } from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';

interface Bullet { text: string; type: string; }

interface Props {
  debtorId: string;
  withdrawable: number;
  hasEarnings: boolean;
}

export default function AIFinancialPlanner({ debtorId, withdrawable, hasEarnings }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [advice, setAdvice] = useState<Bullet[]>([]);
  const [loading, setLoading] = useState(false);
  const [savingsGoal, setSavingsGoal] = useState(() => {
    try { const p = localStorage.getItem('trabahobayad_profile'); return p ? (JSON.parse(p).savingsGoal || 0) : 0; } catch { return 0; }
  });
  const [showSavingsInput, setShowSavingsInput] = useState(false);
  const [savingsInput, setSavingsInput] = useState('');

  const fetchAdvice = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/ai/financial-plan`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ debtorId }),
      });
      const data = await res.json();
      if (data.advice) setAdvice(data.advice);
    } catch { setAdvice([{ text: 'Hindi ma-load ang advice. Subukan muli.', type: 'general' }]); }
    setLoading(false);
  };

  const handleExpand = () => {
    setExpanded(!expanded);
    if (!expanded && advice.length === 0) fetchAdvice();
  };

  const handleSavingsGoal = () => {
    const amount = Number(savingsInput);
    if (amount > 0) {
      setSavingsGoal(amount);
      setShowSavingsInput(false);
      try {
        const p = localStorage.getItem('trabahobayad_profile');
        if (p) { const parsed = JSON.parse(p); parsed.savingsGoal = amount; localStorage.setItem('trabahobayad_profile', JSON.stringify(parsed)); }
      } catch {}
    }
  };

  const getDotColor = (type: string) => {
    if (type === 'savings') return 'bg-[#1D9E75]';
    if (type === 'progress') return 'bg-[#1B4F8A]';
    if (type === 'expenses') return 'bg-[#E8A020]';
    return 'bg-gray-400';
  };

  // Teaser for new users
  if (!hasEarnings) {
    return (
      <div className="bg-white rounded-2xl shadow-sm p-4 border border-dashed border-gray-200">
        <p className="text-sm text-gray-400 text-center">
          <Sparkles size={16} className="text-[#1B4F8A] inline mr-1" />I-unlock ang iyong AI Financial Planner sa pag-complete ng unang gig
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
      {/* Header — tap to expand */}
      <button onClick={handleExpand} className="w-full flex items-center justify-between px-4 py-3 min-h-[44px]">
        <div>
          <p className="text-sm font-semibold text-gray-800"><Sparkles size={16} className="text-[#1B4F8A] inline mr-1" />AI Financial Planner</p>
          <p className="text-xs text-gray-500">Paano mo gagamitin ang iyong ₱{withdrawable.toLocaleString('en-PH')}?</p>
        </div>
        <ChevronDown size={18} className={`text-gray-400 transition-transform ${expanded ? 'rotate-180' : ''}`} />
      </button>

      {/* Expanded content */}
      {expanded && (
        <div className="px-4 pb-4 border-t border-gray-100 pt-3 space-y-3">
          {loading ? (
            <div className="flex items-center justify-center py-4"><Loader2 size={20} className="animate-spin text-[#1B4F8A]" /></div>
          ) : (
            <>
              {advice.map((bullet, i) => (
                <div key={i} className="flex items-start gap-2">
                  <div className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${getDotColor(bullet.type)}`} />
                  <p className="text-xs text-gray-700 leading-relaxed">{bullet.text}</p>
                </div>
              ))}

              <button onClick={fetchAdvice} className="flex items-center gap-1.5 text-xs text-[#1B4F8A] font-medium min-h-[36px]">
                <RefreshCw size={12} /> Mag-refresh ng Advice
              </button>

              {/* Savings Goal */}
              {savingsGoal > 0 ? (
                <div className="bg-[#1D9E75]/5 border border-[#1D9E75]/20 rounded-xl p-3">
                  <div className="flex items-center gap-2 mb-1">
                    <PiggyBank size={14} className="text-[#1D9E75]" />
                    <p className="text-xs font-medium text-[#1D9E75]">Ipon Goal: ₱{savingsGoal.toLocaleString('en-PH')}</p>
                  </div>
                  <div className="w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
                    <div className="h-full bg-[#1D9E75] rounded-full" style={{ width: '0%' }} />
                  </div>
                </div>
              ) : showSavingsInput ? (
                <div className="flex gap-2">
                  <input type="number" value={savingsInput} onChange={e => setSavingsInput(e.target.value)} placeholder="₱ Goal" className="flex-1 px-3 py-2 rounded-lg border border-gray-200 text-xs min-h-[36px]" />
                  <button onClick={handleSavingsGoal} className="px-3 py-2 bg-[#1D9E75] text-white text-xs font-medium rounded-lg min-h-[36px]">Save</button>
                </div>
              ) : (
                <button onClick={() => setShowSavingsInput(true)} className="flex items-center gap-1.5 text-xs text-[#1D9E75] font-medium min-h-[36px]">
                  <PiggyBank size={12} /> Mag-ipon din ako!
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
