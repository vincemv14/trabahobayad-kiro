import { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import { Users, TrendingUp, Percent, Shield, Download, Inbox } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';

interface Portfolio { totalAccounts: number; totalPortfolio: number; totalRecovered: number; recoveryRate: number; activeEarners: number; holidayCount: number; }
interface DebtorRow { id: string; fullName: string; debtAmount: number; currentBalance: number; totalGrossEarned: number; splitRatio: number; status: string; holidayActive: boolean; lastActiveAt: string; }
interface TxRow { id: string; debtorName: string; taskTitle: string; grossAmount: number; debtShare: number; debtorShare: number; timestamp: string; }

type Tab = 'portfolio' | 'debtors' | 'earnings' | 'ob' | 'ptp' | 'notifications';

export default function Agency() {
  const [tab, setTab] = useState<Tab>('portfolio');
  const [portfolio, setPortfolio] = useState<Portfolio | null>(null);
  const [agencyDebtors, setAgencyDebtors] = useState<DebtorRow[]>([]);
  const [transactions, setTransactions] = useState<TxRow[]>([]);

  const fetchData = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/agency/data`);
      const data = await res.json();
      setPortfolio(data.portfolio);
      setAgencyDebtors(data.debtors);
      setTransactions(data.transactions);
    } catch {}
  };

  useEffect(() => { fetchData(); }, []);

  // Socket.io for real-time
  useEffect(() => {
    const socket = io(API_BASE);
    socket.on('connect', () => { socket.emit('join:agency'); });
    socket.on('agency_update', () => { fetchData(); });
    return () => { socket.disconnect(); };
  }, []);

  const fmt = (n: number) => `₱${n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <div className="min-h-screen bg-[#F8FAFC] font-inter overflow-x-hidden">
      <header className="bg-white border-b border-gray-200 px-4 lg:px-6 py-4">
        <h1 className="text-lg lg:text-xl font-bold text-[#1B4F8A]">Agency Dashboard</h1>
        <p className="text-xs text-gray-500">Real-time portfolio monitoring</p>
      </header>
      <nav className="bg-white border-b border-gray-200 px-4 lg:px-6 overflow-x-auto scrollbar-hide">
        <div className="flex gap-1 min-w-max">
        {([['portfolio','Portfolio'],['debtors','Debtors'],['earnings','Earnings'],['ob','OB'],['ptp','PTP'],['notifications','Notif']] as [Tab,string][]).map(([k,l]) => (
          <button key={k} onClick={() => setTab(k)} className={`px-3 lg:px-4 py-3 text-xs lg:text-sm font-medium border-b-2 whitespace-nowrap ${tab === k ? 'border-[#1B4F8A] text-[#1B4F8A]' : 'border-transparent text-gray-500'}`}>{l}</button>
        ))}
        </div>
      </nav>

      <main className="p-4 lg:p-6 max-w-5xl mx-auto overflow-x-hidden">
        {tab === 'portfolio' && (
          <div className="space-y-6">
            {!portfolio || portfolio.totalAccounts === 0 ? (
              <Empty msg="Wala pang nakarehistrong debtor. Mag-register ng debtor para makita ang stats." />
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <Stat icon={<Users size={20} className="text-[#1B4F8A]" />} label="Total Accounts" value={portfolio.totalAccounts.toString()} />
                  <Stat icon={<TrendingUp size={20} className="text-[#1D9E75]" />} label="Total Recovered" value={fmt(portfolio.totalRecovered)} />
                  <Stat icon={<Percent size={20} className="text-[#E8A020]" />} label="Recovery Rate" value={`${portfolio.recoveryRate}%`} />
                  <Stat icon={<Shield size={20} className="text-[#1D9E75]" />} label="Holiday Active" value={portfolio.holidayCount.toString()} />
                </div>
                <div className="bg-white rounded-2xl border border-gray-200 p-6">
                  <h3 className="text-sm font-semibold text-gray-700 mb-4">Portfolio Summary</h3>
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={[{ name: 'Total Debt', value: portfolio.totalPortfolio }, { name: 'Recovered', value: portfolio.totalRecovered }]}>
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} /><YAxis tick={{ fontSize: 11 }} /><Tooltip formatter={(v: number) => fmt(v)} />
                      <Bar dataKey="value" fill="#1B4F8A" radius={[4,4,0,0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </>
            )}
          </div>
        )}

        {tab === 'debtors' && (
          agencyDebtors.length === 0 ? <Empty msg="Wala pang nakarehistrong debtor." /> : (
            <div className="bg-white rounded-2xl border border-gray-200 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50"><tr>
                  <th className="text-left px-4 py-3 font-medium text-gray-500">Name</th>
                  <th className="text-right px-4 py-3 font-medium text-gray-500">Orig Debt</th>
                  <th className="text-right px-4 py-3 font-medium text-gray-500">Balance</th>
                  <th className="text-right px-4 py-3 font-medium text-gray-500">Earned</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-500">Status</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-500">Holiday</th>
                </tr></thead>
                <tbody className="divide-y divide-gray-100">
                  {agencyDebtors.map(d => (
                    <tr key={d.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium text-gray-800">{d.fullName}</td>
                      <td className="px-4 py-3 text-right text-gray-600">{fmt(d.debtAmount)}</td>
                      <td className="px-4 py-3 text-right text-gray-800 font-medium">{fmt(d.currentBalance)}</td>
                      <td className="px-4 py-3 text-right text-[#1D9E75]">{fmt(d.totalGrossEarned)}</td>
                      <td className="px-4 py-3"><StatusBadge status={d.status} /></td>
                      <td className="px-4 py-3">{d.holidayActive && <span className="text-[10px] bg-green-50 text-green-700 px-2 py-0.5 rounded font-medium">Active</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}

        {tab === 'earnings' && (
          transactions.length === 0 ? <Empty msg="Wala pang transaksyon. Mag-approve ng task para makita ang earnings log." /> : (
            <div className="space-y-4">
              <div className="flex justify-end"><button className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1B4F8A] bg-[#1B4F8A]/5 rounded-lg"><Download size={12} /> Export CSV</button></div>
              <div className="bg-white rounded-2xl border border-gray-200 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50"><tr>
                    <th className="text-left px-4 py-3 font-medium text-gray-500">Date</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-500">Debtor</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-500">Task</th>
                    <th className="text-right px-4 py-3 font-medium text-gray-500">Gross</th>
                    <th className="text-right px-4 py-3 font-medium text-gray-500">To Debt</th>
                    <th className="text-right px-4 py-3 font-medium text-gray-500">To Worker</th>
                  </tr></thead>
                  <tbody className="divide-y divide-gray-100">
                    {transactions.map(tx => (
                      <tr key={tx.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-xs text-gray-500">{new Date(tx.timestamp).toLocaleDateString()}</td>
                        <td className="px-4 py-3 text-gray-800">{tx.debtorName}</td>
                        <td className="px-4 py-3 text-gray-600">{tx.taskTitle}</td>
                        <td className="px-4 py-3 text-right font-medium">{fmt(tx.grossAmount)}</td>
                        <td className="px-4 py-3 text-right text-[#1D9E75] font-medium">{fmt(tx.debtShare)}</td>
                        <td className="px-4 py-3 text-right text-[#E8A020] font-medium">{fmt(tx.debtorShare)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )
        )}

        {tab === 'ob' && (
          <OBMonitoringTab debtors={agencyDebtors} />
        )}

        {tab === 'ptp' && (
          <PTPManagementTab debtors={agencyDebtors} />
        )}

        {tab === 'notifications' && (
          <AgencyNotificationCenter debtors={agencyDebtors} />
        )}
      </main>
    </div>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (<div className="bg-white rounded-2xl border border-gray-200 p-5 flex items-center gap-3"><div className="w-10 h-10 rounded-xl bg-gray-50 flex items-center justify-center">{icon}</div><div><p className="text-xs text-gray-500">{label}</p><p className="text-lg font-bold text-gray-900">{value}</p></div></div>);
}

function Empty({ msg }: { msg: string }) {
  return (<div className="bg-white rounded-2xl border border-gray-200 p-12 flex flex-col items-center text-center"><Inbox size={40} className="text-gray-300 mb-3" /><p className="text-sm text-gray-500">{msg}</p></div>);
}

function StatusBadge({ status }: { status: string }) {
  const c: Record<string, string> = { registered: 'bg-blue-50 text-blue-700', earning: 'bg-green-50 text-green-700', dormant: 'bg-gray-100 text-gray-600', cleared: 'bg-amber-50 text-amber-700' };
  return <span className={`px-2 py-0.5 rounded text-xs font-medium ${c[status] || c.registered}`}>{status.charAt(0).toUpperCase() + status.slice(1)}</span>;
}

// =============================================================================
// OB Monitoring Tab
// =============================================================================
function OBMonitoringTab({ debtors }: { debtors: DebtorRow[] }) {
  const [summary, setSummary] = useState<{ met: number; onTrack: number; atRisk: number; total: number } | null>(null);
  const [arrangements, setArrangements] = useState<Map<string, { monthlyTarget: number; paidThisMonth: number; percentage: number; status: string }>>(new Map());
  const [showForm, setShowForm] = useState<string | null>(null);
  const [formTarget, setFormTarget] = useState('');
  const [formMonths, setFormMonths] = useState('12');

  useEffect(() => {
    fetch(`${API_BASE}/api/ptp/summary/all`).then(r => r.json()).then(d => setSummary(d)).catch(() => {});
    // Fetch progress for each debtor
    debtors.forEach(d => {
      fetch(`${API_BASE}/api/arrangements/${d.id}/progress`).then(r => r.json()).then(data => {
        if (data.progress) {
          setArrangements(prev => new Map(prev).set(d.id, {
            monthlyTarget: data.target, paidThisMonth: data.paidSoFar,
            percentage: data.percentage, status: data.percentage >= 100 ? 'met' : data.onTrack ? 'on_track' : 'at_risk',
          }));
        }
      }).catch(() => {});
    });
  }, [debtors]);

  const handleCreateArrangement = async (debtorId: string) => {
    if (!formTarget) return;
    await fetch(`${API_BASE}/api/arrangements`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ debtorId, monthlyTarget: Number(formTarget), totalMonths: Number(formMonths), dueDay: 30 }),
    });
    setShowForm(null); setFormTarget(''); setFormMonths('12');
    // Refresh
    window.location.reload();
  };

  const fmt = (n: number) => `₱${n.toLocaleString('en-PH', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

  return (
    <div className="space-y-6">
      {/* Summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Stat icon={<Users size={20} className="text-[#1D9E75]" />} label="Met Target" value={String(summary?.met || 0)} />
        <Stat icon={<TrendingUp size={20} className="text-[#E8A020]" />} label="On Track" value={String(summary?.onTrack || 0)} />
        <Stat icon={<Percent size={20} className="text-red-500" />} label="At Risk" value={String(summary?.atRisk || 0)} />
        <Stat icon={<Shield size={20} className="text-[#1B4F8A]" />} label="Total Monitored" value={String(summary?.total || 0)} />
      </div>

      {/* Debtor OB Table */}
      {debtors.length === 0 ? (
        <Empty msg="Wala pang debtors na may payment arrangement." />
      ) : (
        <div className="bg-white rounded-2xl border border-gray-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-gray-500">Debtor</th>
                <th className="text-right px-4 py-3 font-medium text-gray-500">OB</th>
                <th className="text-right px-4 py-3 font-medium text-gray-500">Monthly Target</th>
                <th className="text-right px-4 py-3 font-medium text-gray-500">This Month</th>
                <th className="text-center px-4 py-3 font-medium text-gray-500">% Met</th>
                <th className="text-left px-4 py-3 font-medium text-gray-500">Status</th>
                <th className="text-left px-4 py-3 font-medium text-gray-500">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {debtors.map(d => {
                const arr = arrangements.get(d.id);
                const rowColor = arr ? (arr.status === 'met' ? 'bg-green-50/50' : arr.status === 'on_track' ? '' : 'bg-red-50/30') : '';
                return (
                  <tr key={d.id} className={`hover:bg-gray-50 ${rowColor}`}>
                    <td className="px-4 py-3 font-medium text-gray-800">{d.fullName}</td>
                    <td className="px-4 py-3 text-right text-gray-600">{fmt(d.debtAmount)}</td>
                    <td className="px-4 py-3 text-right">{arr ? <span className="font-medium text-[#1B4F8A]">{fmt(arr.monthlyTarget)}</span> : <span className="text-gray-400">—</span>}</td>
                    <td className="px-4 py-3 text-right">{arr ? <span className="font-medium">{fmt(arr.paidThisMonth)}</span> : '—'}</td>
                    <td className="px-4 py-3 text-center">{arr ? <span className="font-bold">{arr.percentage}%</span> : '—'}</td>
                    <td className="px-4 py-3">{arr ? <OBStatusBadge status={arr.status} /> : <span className="text-[10px] text-gray-400">No arrangement</span>}</td>
                    <td className="px-4 py-3">
                      {!arr ? (
                        <button onClick={() => setShowForm(d.id)} className="text-xs text-[#1B4F8A] font-medium hover:underline">Set Target</button>
                      ) : (
                        <span className="text-xs text-gray-400">Active</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Set Arrangement Form Modal */}
      {showForm && (
        <>
          <div className="fixed inset-0 bg-black/40 z-40" onClick={() => setShowForm(null)} />
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl p-6 max-w-sm w-full">
              <h3 className="text-base font-bold text-gray-900 mb-4">Set Monthly Arrangement</h3>
              <div className="space-y-3">
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">Monthly Target Amount (₱)</label>
                  <input type="number" value={formTarget} onChange={e => setFormTarget(e.target.value)} placeholder="2500" className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">Total Months</label>
                  <input type="number" value={formMonths} onChange={e => setFormMonths(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm" />
                </div>
              </div>
              <div className="flex gap-2 mt-4">
                <button onClick={() => setShowForm(null)} className="flex-1 py-2.5 border border-gray-200 text-gray-600 text-sm rounded-xl">Cancel</button>
                <button onClick={() => handleCreateArrangement(showForm)} className="flex-1 py-2.5 bg-[#1B4F8A] text-white text-sm font-medium rounded-xl">Save</button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function OBStatusBadge({ status }: { status: string }) {
  const c: Record<string, { bg: string; label: string }> = {
    met: { bg: 'bg-green-50 text-green-700', label: 'Met ✓' },
    on_track: { bg: 'bg-amber-50 text-amber-700', label: 'On Track' },
    at_risk: { bg: 'bg-red-50 text-red-600', label: 'At Risk' },
  };
  const cfg = c[status] || c.at_risk;
  return <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${cfg.bg}`}>{cfg.label}</span>;
}

// =============================================================================
// Agency Notification Center
// =============================================================================
function AgencyNotificationCenter({ debtors }: { debtors: DebtorRow[] }) {
  const [selectedDebtors, setSelectedDebtors] = useState<Set<string>>(new Set());
  const [template, setTemplate] = useState('due_date_reminder');
  const [customMessage, setCustomMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sentLog, setSentLog] = useState<{ recipient: string; type: string; message: string; sentAt: string; read: boolean }[]>([]);

  const TEMPLATES: Record<string, { title: string; message: string }> = {
    due_date_reminder: { title: '7 Araw Bago Mag-Due', message: 'Kumusta ka! 7 araw na lang bago mag-due ang iyong monthly payment. Mag-gig na para maabot ang target!' },
    due_date_urgent: { title: '3 Araw Na Lang!', message: 'Attention: 3 araw na lang! Tingnan ang mga available na gig ngayon.' },
    overdue_alert: { title: 'Huwag Mag-alala', message: 'Huwag mag-alala — simulan nating bawiin ngayong buwan. Mag-gig tayo ngayon!' },
    encouragement: { title: 'Magaling Ka!', message: 'Tuloy-tuloy lang ang pagsisikap mo. Malapit ka nang maabot ang target!' },
    new_gig_alert: { title: 'Bagong Gig Available!', message: 'May bagong gig na tugma sa iyong skills. Mag-apply na bago mapuno!' },
    custom: { title: '', message: '' },
  };

  const toggleDebtor = (id: string) => {
    setSelectedDebtors(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  };

  const selectAll = () => setSelectedDebtors(new Set(debtors.map(d => d.id)));
  const selectNone = () => setSelectedDebtors(new Set());

  const handleSend = async () => {
    if (selectedDebtors.size === 0) return;
    setSending(true);
    const tmpl = TEMPLATES[template];
    const title = template === 'custom' ? customMessage.slice(0, 50) : tmpl.title;
    const message = template === 'custom' ? customMessage : tmpl.message;

    for (const debtorId of selectedDebtors) {
      try {
        await fetch(`${API_BASE}/api/notifications`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ debtorId, type: template, title, message, actionUrl: '/gigs' }),
        });
        const debtor = debtors.find(d => d.id === debtorId);
        setSentLog(prev => [{ recipient: debtor?.fullName || debtorId, type: template, message: message.slice(0, 80), sentAt: new Date().toISOString(), read: false }, ...prev]);
      } catch {}
    }
    setSending(false);
    setSelectedDebtors(new Set());
  };

  return (
    <div className="space-y-6">
      {/* Send Notification UI */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6">
        <h3 className="text-sm font-bold text-gray-900 mb-4">Send Notification</h3>

        {/* Select Debtors */}
        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-medium text-gray-600">Select Debtors ({selectedDebtors.size} selected)</label>
            <div className="flex gap-2">
              <button onClick={selectAll} className="text-[10px] text-[#1B4F8A] font-medium">Select All</button>
              <button onClick={selectNone} className="text-[10px] text-gray-500 font-medium">Clear</button>
            </div>
          </div>
          <div className="max-h-32 overflow-y-auto border border-gray-200 rounded-xl p-2 space-y-1">
            {debtors.length === 0 ? <p className="text-xs text-gray-400 p-2">No debtors registered</p> : debtors.map(d => (
              <label key={d.id} className="flex items-center gap-2 px-2 py-1 rounded-lg hover:bg-gray-50 cursor-pointer">
                <input type="checkbox" checked={selectedDebtors.has(d.id)} onChange={() => toggleDebtor(d.id)} className="w-3.5 h-3.5 rounded" />
                <span className="text-xs text-gray-700">{d.fullName}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Template */}
        <div className="mb-4">
          <label className="text-xs font-medium text-gray-600 mb-1.5 block">Notification Template</label>
          <select value={template} onChange={e => setTemplate(e.target.value)} className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm">
            <option value="due_date_reminder">Due Date Reminder (7 days)</option>
            <option value="due_date_urgent">Due Date Urgent (3 days)</option>
            <option value="overdue_alert">Overdue Alert</option>
            <option value="encouragement">Encouragement</option>
            <option value="new_gig_alert">New Gig Alert</option>
            <option value="custom">Custom Message</option>
          </select>
        </div>

        {/* Custom message */}
        {template === 'custom' && (
          <div className="mb-4">
            <label className="text-xs font-medium text-gray-600 mb-1.5 block">Custom Message</label>
            <textarea value={customMessage} onChange={e => setCustomMessage(e.target.value)} rows={3} placeholder="Write a kind, encouraging message in Filipino..." className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm resize-none" />
          </div>
        )}

        {/* Preview */}
        {template !== 'custom' && (
          <div className="bg-gray-50 rounded-xl p-3 mb-4">
            <p className="text-xs font-medium text-gray-700">{TEMPLATES[template].title}</p>
            <p className="text-[10px] text-gray-500 mt-0.5">{TEMPLATES[template].message}</p>
          </div>
        )}

        <button onClick={handleSend} disabled={sending || selectedDebtors.size === 0} className="w-full py-3 bg-[#1B4F8A] text-white font-semibold text-sm rounded-xl disabled:opacity-50">
          {sending ? 'Sending...' : `Send to ${selectedDebtors.size} Debtor${selectedDebtors.size !== 1 ? 's' : ''}`}
        </button>
      </div>

      {/* Sent Log */}
      <div className="bg-white rounded-2xl border border-gray-200 overflow-x-auto">
        <div className="px-6 py-4 border-b border-gray-100">
          <h3 className="text-sm font-bold text-gray-700">Notification Log</h3>
        </div>
        {sentLog.length === 0 ? (
          <div className="p-8 text-center"><p className="text-xs text-gray-400">No notifications sent yet</p></div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50"><tr>
              <th className="text-left px-4 py-2 text-xs font-medium text-gray-500">Recipient</th>
              <th className="text-left px-4 py-2 text-xs font-medium text-gray-500">Type</th>
              <th className="text-left px-4 py-2 text-xs font-medium text-gray-500">Message</th>
              <th className="text-left px-4 py-2 text-xs font-medium text-gray-500">Sent</th>
            </tr></thead>
            <tbody className="divide-y divide-gray-50">
              {sentLog.slice(0, 20).map((log, i) => (
                <tr key={i} className="hover:bg-gray-50">
                  <td className="px-4 py-2 text-xs text-gray-800">{log.recipient}</td>
                  <td className="px-4 py-2 text-xs text-gray-600">{log.type.replace(/_/g, ' ')}</td>
                  <td className="px-4 py-2 text-[10px] text-gray-500 max-w-[200px] truncate">{log.message}</td>
                  <td className="px-4 py-2 text-[10px] text-gray-400">{new Date(log.sentAt).toLocaleTimeString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// =============================================================================
// PTP Management Tab
// =============================================================================
function PTPManagementTab({ debtors: debtorList }: { debtors: DebtorRow[] }) {
  const [ptps, setPtps] = useState<{ id: string; debtorId: string; debtorName: string; promiseDate: string; promiseAmount: number; actualPaid: number; status: string; channel: string; notes: string }[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [formDebtor, setFormDebtor] = useState('');
  const [formDate, setFormDate] = useState('');
  const [formAmount, setFormAmount] = useState('');
  const [formChannel, setFormChannel] = useState('call');
  const [formNotes, setFormNotes] = useState('');

  const fetchPtps = () => {
    fetch(`${API_BASE}/api/ptp/all`).then(r => r.json()).then(d => setPtps(d.ptpRecords || [])).catch(() => {});
  };

  useEffect(() => { fetchPtps(); }, []);

  // Listen for real-time PTP updates from debtor commits
  useEffect(() => {
    const socket = io(API_BASE);
    socket.on('connect', () => { socket.emit('join:agency'); });
    socket.on('agency_update', (data: { type: string; debtorName?: string; promiseAmount?: number; promiseDate?: string; channel?: string; notes?: string }) => {
      if (data.type === 'new_ptp') {
        // Add new PTP to the top of the list immediately
        setPtps(prev => [{
          id: `ptp-live-${Date.now()}`,
          debtorId: '',
          debtorName: data.debtorName || 'Debtor',
          promiseDate: data.promiseDate || '',
          promiseAmount: data.promiseAmount || 0,
          actualPaid: 0,
          status: 'pending',
          channel: data.channel || 'app',
          notes: data.notes || '',
        }, ...prev]);
      }
    });
    return () => { socket.disconnect(); };
  }, []);

  const handleLogPtp = async () => {
    if (!formDebtor || !formDate || !formAmount) return;
    await fetch(`${API_BASE}/api/ptp`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ debtorId: formDebtor, promiseDate: formDate, promiseAmount: Number(formAmount), channel: formChannel, notes: formNotes }),
    });
    setShowForm(false); setFormDebtor(''); setFormDate(''); setFormAmount(''); setFormNotes('');
    // Refresh
    fetchPtps();
  };

  const brokenCount = ptps.filter(p => p.status === 'broken').length;
  const keptCount = ptps.filter(p => p.status === 'kept').length;
  const totalCount = ptps.length;
  const keptRate = totalCount > 0 ? Math.round((keptCount / totalCount) * 100) : 0;

  const fmt = (n: number) => `₱${n.toLocaleString('en-PH', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

  const statusCfg: Record<string, { bg: string; label: string }> = {
    pending: { bg: 'bg-gray-100 text-gray-600', label: 'Pending' },
    kept: { bg: 'bg-green-50 text-green-700', label: 'Kept ✓' },
    broken: { bg: 'bg-red-50 text-red-600', label: 'Broken ✗' },
    partial: { bg: 'bg-amber-50 text-amber-700', label: 'Partial ~' },
  };

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Stat icon={<Users size={20} className="text-[#1B4F8A]" />} label="Total PTPs" value={String(totalCount)} />
        <Stat icon={<TrendingUp size={20} className="text-[#1D9E75]" />} label="Kept" value={String(keptCount)} />
        <Stat icon={<Percent size={20} className="text-red-500" />} label="Broken" value={String(brokenCount)} />
        <Stat icon={<Shield size={20} className="text-[#E8A020]" />} label="Kept Rate" value={`${keptRate}%`} />
      </div>

      {/* Log PTP Button */}
      <button onClick={() => setShowForm(true)} className="px-5 py-2.5 bg-[#1B4F8A] text-white text-sm font-medium rounded-xl">+ Log New PTP</button>

      {/* PTP Table */}
      {ptps.length === 0 ? (
        <Empty msg="Wala pang PTP records. Log a new promise." />
      ) : (
        <div className="bg-white rounded-2xl border border-gray-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50"><tr>
              <th className="text-left px-4 py-2 text-xs font-medium text-gray-500">Debtor</th>
              <th className="text-left px-4 py-2 text-xs font-medium text-gray-500">Promise Date</th>
              <th className="text-right px-4 py-2 text-xs font-medium text-gray-500">Amount</th>
              <th className="text-left px-4 py-2 text-xs font-medium text-gray-500">Channel</th>
              <th className="text-left px-4 py-2 text-xs font-medium text-gray-500">Status</th>
            </tr></thead>
            <tbody className="divide-y divide-gray-50">
              {ptps.slice(0, 30).map(p => {
                const cfg = statusCfg[p.status] || statusCfg.pending;
                return (
                  <tr key={p.id} className={`hover:bg-gray-50 ${p.status === 'broken' ? 'bg-red-50/30' : ''}`}>
                    <td className="px-4 py-2 text-xs text-gray-800 font-medium">{p.debtorName}</td>
                    <td className="px-4 py-2 text-xs text-gray-600">{p.promiseDate}</td>
                    <td className="px-4 py-2 text-xs text-right font-medium">{fmt(p.promiseAmount)}</td>
                    <td className="px-4 py-2 text-xs text-gray-500 capitalize">{p.channel}</td>
                    <td className="px-4 py-2"><span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${cfg.bg}`}>{cfg.label}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Log PTP Form Modal */}
      {showForm && (
        <>
          <div className="fixed inset-0 bg-black/40 z-40" onClick={() => setShowForm(false)} />
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl p-6 max-w-sm w-full">
              <h3 className="text-base font-bold text-gray-900 mb-4">Log New PTP</h3>
              <div className="space-y-3">
                <select value={formDebtor} onChange={e => setFormDebtor(e.target.value)} className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm">
                  <option value="">Select Debtor</option>
                  {debtorList.map(d => <option key={d.id} value={d.id}>{d.fullName}</option>)}
                </select>
                <input type="date" value={formDate} onChange={e => setFormDate(e.target.value)} className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm" />
                <input type="number" value={formAmount} onChange={e => setFormAmount(e.target.value)} placeholder="Promise Amount (₱)" className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm" />
                <select value={formChannel} onChange={e => setFormChannel(e.target.value)} className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm">
                  <option value="call">Phone Call</option>
                  <option value="sms">SMS</option>
                  <option value="email">Email</option>
                  <option value="app">In-App</option>
                  <option value="in_person">In Person</option>
                </select>
                <input type="text" value={formNotes} onChange={e => setFormNotes(e.target.value)} placeholder="Notes (optional)" className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm" />
              </div>
              <div className="flex gap-2 mt-4">
                <button onClick={() => setShowForm(false)} className="flex-1 py-2.5 border border-gray-200 text-gray-600 text-sm rounded-xl">Cancel</button>
                <button onClick={handleLogPtp} className="flex-1 py-2.5 bg-[#1B4F8A] text-white text-sm font-medium rounded-xl">Save PTP</button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
