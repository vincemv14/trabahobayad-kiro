import { useState } from 'react';
import { Download, Plus, X } from 'lucide-react';
import ClientSidebar from '../../components/ClientSidebar';

const MOCK_TRANSACTIONS = [
  { id: '1', date: '2025-06-14', task: 'Data Entry — Batch 5', worker: 'Worker #4821', amount: 600, status: 'Paid' },
  { id: '2', date: '2025-06-14', task: 'Customer Support Chat', worker: 'Worker #7293', amount: 850, status: 'Paid' },
  { id: '3', date: '2025-06-13', task: 'Tagalog Transcription', worker: 'Worker #1056', amount: 1200, status: 'Paid' },
  { id: '4', date: '2025-06-12', task: 'Content Moderation', worker: 'Worker #3847', amount: 500, status: 'Paid' },
  { id: '5', date: '2025-06-12', task: 'Email VA Management', worker: 'Worker #9102', amount: 950, status: 'Pending' },
  { id: '6', date: '2025-06-11', task: 'Image Annotation', worker: 'Worker #6234', amount: 300, status: 'Paid' },
];

export default function Billing() {
  const [showTopUp, setShowTopUp] = useState(false);
  const walletBalance = 48250;
  const monthlySpend = 12400;

  const formatPHP = (n: number) => `₱${n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <div className="lg:flex min-h-screen bg-[#F8FAFC] font-inter">
      <ClientSidebar />
      <main className="flex-1 p-4 pt-16 lg:pt-8 lg:p-8 overflow-x-hidden">
        <h1 className="text-xl font-bold text-gray-900 mb-6">Billing</h1>

        {/* Top row cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <div className="bg-white rounded-2xl border border-gray-200 p-6">
            <p className="text-xs text-gray-500 mb-1">Current Wallet Balance</p>
            <p className="text-3xl font-extrabold text-[#E8A020]">{formatPHP(walletBalance)}</p>
            <button
              onClick={() => setShowTopUp(true)}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2.5 bg-[#E8A020] text-white text-sm font-medium rounded-xl hover:bg-[#d4911c] transition-colors"
            >
              <Plus size={16} /> Mag-top up
            </button>
          </div>
          <div className="bg-white rounded-2xl border border-gray-200 p-6">
            <p className="text-xs text-gray-500 mb-1">Monthly Spending (June 2025)</p>
            <p className="text-3xl font-extrabold text-gray-900">{formatPHP(monthlySpend)}</p>
            <p className="text-xs text-gray-400 mt-2">6 tasks paid this month</p>
          </div>
        </div>

        {/* Transaction table */}
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-700">Transaction History</h2>
            <button className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1B4F8A] bg-[#1B4F8A]/5 rounded-lg hover:bg-[#1B4F8A]/10">
              <Download size={12} /> Export CSV
            </button>
          </div>
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-6 py-3 font-medium text-gray-500">Date</th>
                <th className="text-left px-6 py-3 font-medium text-gray-500">Task</th>
                <th className="text-left px-6 py-3 font-medium text-gray-500">Worker</th>
                <th className="text-right px-6 py-3 font-medium text-gray-500">Amount</th>
                <th className="text-left px-6 py-3 font-medium text-gray-500">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {MOCK_TRANSACTIONS.map((tx) => (
                <tr key={tx.id} className="hover:bg-gray-50">
                  <td className="px-6 py-3 text-gray-500 text-xs">{tx.date}</td>
                  <td className="px-6 py-3 text-gray-800 font-medium">{tx.task}</td>
                  <td className="px-6 py-3 text-gray-600">{tx.worker}</td>
                  <td className="px-6 py-3 text-right font-medium text-gray-900">{formatPHP(tx.amount)}</td>
                  <td className="px-6 py-3">
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${tx.status === 'Paid' ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'}`}>
                      {tx.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Top-up Modal */}
        {showTopUp && (
          <>
            <div className="fixed inset-0 bg-black/40 z-40" onClick={() => setShowTopUp(false)} />
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl shadow-2xl p-6 max-w-sm w-full relative">
                <button onClick={() => setShowTopUp(false)} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600">
                  <X size={18} />
                </button>
                <h3 className="text-base font-bold text-gray-900 mb-4">Mag-top up ng Wallet</h3>
                <div className="space-y-3">
                  <div className="bg-gray-50 rounded-xl p-4 text-center">
                    <p className="text-xs text-gray-500 mb-1">GCash QR Code</p>
                    <div className="w-32 h-32 bg-gray-200 rounded-lg mx-auto flex items-center justify-center text-xs text-gray-400">
                      [QR Code]
                    </div>
                    <p className="text-[10px] text-gray-400 mt-2">Scan to send funds</p>
                  </div>
                  <div className="bg-gray-50 rounded-xl p-3">
                    <p className="text-xs font-medium text-gray-700">Maya (PayMaya)</p>
                    <p className="text-xs text-gray-500">Send to: 0917-XXX-XXXX</p>
                  </div>
                  <div className="bg-gray-50 rounded-xl p-3">
                    <p className="text-xs font-medium text-gray-700">Bank Transfer</p>
                    <p className="text-xs text-gray-500">BPI Account: 1234-5678-90 | TrabahoBayad Inc.</p>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
