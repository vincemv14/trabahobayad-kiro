import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Briefcase, CheckCircle, Wallet, Clock, Plus } from 'lucide-react';
import ClientSidebar from '../../components/ClientSidebar';

const CHART_DATA = [
  { day: 'Mon', posted: 3, completed: 2 },
  { day: 'Tue', posted: 5, completed: 3 },
  { day: 'Wed', posted: 2, completed: 4 },
  { day: 'Thu', posted: 4, completed: 3 },
  { day: 'Fri', posted: 6, completed: 5 },
  { day: 'Sat', posted: 1, completed: 2 },
  { day: 'Sun', posted: 3, completed: 1 },
];

const RECENT_ACTIVITY = [
  { id: '1', worker: 'Worker #4821', task: 'Data Entry — Product Listings', amount: 600, time: '5 min ago' },
  { id: '2', worker: 'Worker #7293', task: 'Customer Support Chat', amount: 850, time: '22 min ago' },
  { id: '3', worker: 'Worker #1056', task: 'Tagalog Transcription', amount: 1200, time: '1 hour ago' },
  { id: '4', worker: 'Worker #3847', task: 'Content Moderation', amount: 500, time: '3 hours ago' },
  { id: '5', worker: 'Worker #9102', task: 'Email VA Management', amount: 950, time: '5 hours ago' },
];

export default function ClientDashboard() {
  const navigate = useNavigate();
  const [clientName, setClientName] = useState('Client');

  useEffect(() => {
    const stored = localStorage.getItem('trabahobayad_client');
    if (stored) {
      try { setClientName(JSON.parse(stored).name || 'Client'); } catch { /* */ }
    }
  }, []);

  return (
    <div className="lg:flex min-h-screen bg-[#F8FAFC] font-inter">
      <ClientSidebar />

      <main className="flex-1 p-4 pt-16 lg:pt-8 lg:p-8 overflow-x-hidden">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-xl font-bold text-gray-900">Magandang araw, {clientName}!</h1>
            <p className="text-sm text-gray-500">Welcome to your client dashboard</p>
          </div>
          <span className="px-3 py-1 bg-[#E8A020]/10 text-[#E8A020] text-xs font-bold rounded-full uppercase">
            Client
          </span>
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4 mb-6 lg:mb-8">
          <StatCard icon={<Briefcase size={20} />} label="Aktibong Tasks" value="12" color="#1B4F8A" />
          <StatCard icon={<CheckCircle size={20} />} label="Natapos na Tasks" value="47" color="#1D9E75" />
          <StatCard icon={<Wallet size={20} />} label="Kabuuang Pondo" value="₱48,250.00" color="#E8A020" />
          <StatCard icon={<Clock size={20} />} label="Oras na Natipid" value="156 hrs" color="#6B7280" />
        </div>

        {/* Chart + Recent Activity */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Chart */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-200 p-6">
            <h2 className="text-sm font-semibold text-gray-700 mb-4">Tasks Posted vs Completed (Last 7 Days)</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={CHART_DATA}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="posted" name="Posted" fill="#E8A020" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="completed" name="Completed" fill="#1D9E75" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Recent Activity */}
          <div className="bg-white rounded-2xl border border-gray-200 p-6">
            <h2 className="text-sm font-semibold text-gray-700 mb-4">Recent Activity</h2>
            <div className="space-y-3">
              {RECENT_ACTIVITY.map((a) => (
                <div key={a.id} className="flex items-start gap-3 pb-3 border-b border-gray-50 last:border-0">
                  <div className="w-8 h-8 bg-[#1D9E75]/10 rounded-lg flex items-center justify-center shrink-0">
                    <CheckCircle size={14} className="text-[#1D9E75]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-gray-800 truncate">{a.task}</p>
                    <p className="text-[10px] text-gray-400">{a.worker} · {a.time}</p>
                  </div>
                  <span className="text-xs font-bold text-[#1D9E75]">₱{a.amount}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Quick Action */}
        <div className="mt-6">
          <button
            onClick={() => navigate('/client/post-task')}
            className="inline-flex items-center gap-2 px-6 py-3 bg-[#E8A020] text-white font-semibold rounded-xl hover:bg-[#d4911c] transition-colors shadow-md"
          >
            <Plus size={18} /> Mag-post ng Bagong Task
          </button>
        </div>
      </main>
    </div>
  );
}

function StatCard({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: string; color: string }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-5">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: `${color}15`, color }}>
          {icon}
        </div>
        <div>
          <p className="text-xs text-gray-500">{label}</p>
          <p className="text-lg font-bold text-gray-900">{value}</p>
        </div>
      </div>
    </div>
  );
}
