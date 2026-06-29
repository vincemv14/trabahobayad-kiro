import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import ClientSidebar from '../../components/ClientSidebar';

type TaskStatus = 'open' | 'in_progress' | 'completed' | 'closed';
type TabFilter = 'all' | TaskStatus;

interface Task {
  id: string; title: string; category: string; slots: number; filled: number;
  completed: number; payout: number; deadline: string; status: TaskStatus;
}

const STATUS_CONFIG: Record<TaskStatus, { bg: string; text: string; label: string }> = {
  open: { bg: 'bg-green-50', text: 'text-green-700', label: 'Bukas' },
  in_progress: { bg: 'bg-blue-50', text: 'text-blue-700', label: 'In Progress' },
  completed: { bg: 'bg-gray-100', text: 'text-gray-600', label: 'Natapos' },
  closed: { bg: 'bg-red-50', text: 'text-red-600', label: 'Sarado' },
};

const MOCK_TASKS: Task[] = [
  { id: '1', title: 'Data Entry — Product Listings', category: 'Data Entry', slots: 10, filled: 7, completed: 5, payout: 600, deadline: '2025-06-20', status: 'open' },
  { id: '2', title: 'Customer Support Chat (Batch 3)', category: 'Customer Support', slots: 5, filled: 5, completed: 3, payout: 850, deadline: '2025-06-18', status: 'in_progress' },
  { id: '3', title: 'Tagalog Audio Transcription', category: 'Transcription', slots: 3, filled: 3, completed: 3, payout: 1200, deadline: '2025-06-15', status: 'completed' },
  { id: '4', title: 'Image Annotation — Vehicles', category: 'Image Annotation', slots: 20, filled: 12, completed: 8, payout: 300, deadline: '2025-06-22', status: 'open' },
  { id: '5', title: 'Social Media Survey', category: 'Survey', slots: 50, filled: 50, completed: 50, payout: 100, deadline: '2025-06-10', status: 'closed' },
];

export default function Tasks() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<TabFilter>('all');

  const tabs: { key: TabFilter; label: string }[] = [
    { key: 'all', label: 'Lahat' },
    { key: 'open', label: 'Bukas' },
    { key: 'in_progress', label: 'In Progress' },
    { key: 'completed', label: 'Natapos' },
    { key: 'closed', label: 'Sarado' },
  ];

  const filtered = tab === 'all' ? MOCK_TASKS : MOCK_TASKS.filter((t) => t.status === tab);

  return (
    <div className="lg:flex min-h-screen bg-[#F8FAFC] font-inter">
      <ClientSidebar />
      <main className="flex-1 p-4 pt-16 lg:pt-8 lg:p-8 overflow-x-hidden">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-xl font-bold text-gray-900">Aking mga Task</h1>
          <button onClick={() => navigate('/client/post-task')} className="inline-flex items-center gap-2 px-4 py-2 bg-[#E8A020] text-white text-sm font-medium rounded-xl hover:bg-[#d4911c] transition-colors">
            <Plus size={16} /> Post Task
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mb-4 border-b border-gray-200">
          {tabs.map((t) => (
            <button key={t.key} onClick={() => setTab(t.key)} className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${tab === t.key ? 'border-[#E8A020] text-[#E8A020]' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
              {t.label}
            </button>
          ))}
        </div>

        {/* Table */}
        {filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center">
            <p className="text-gray-400 mb-4">Wala pang tasks. Mag-post ng iyong unang task!</p>
            <button onClick={() => navigate('/client/post-task')} className="px-5 py-2.5 bg-[#E8A020] text-white text-sm font-medium rounded-xl">Post Task</button>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-gray-200 overflow-x-auto">
            <table className="w-full text-sm min-w-[700px]">
              <thead className="bg-gray-50">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-gray-500">Task Title</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-500">Category</th>
                  <th className="text-center px-4 py-3 font-medium text-gray-500">Slots</th>
                  <th className="text-center px-4 py-3 font-medium text-gray-500">Filled</th>
                  <th className="text-center px-4 py-3 font-medium text-gray-500">Done</th>
                  <th className="text-right px-4 py-3 font-medium text-gray-500">Payout</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-500">Deadline</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-500">Status</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-500">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map((task) => {
                  const cfg = STATUS_CONFIG[task.status];
                  return (
                    <tr key={task.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium text-gray-800">{task.title}</td>
                      <td className="px-4 py-3 text-gray-600">{task.category}</td>
                      <td className="px-4 py-3 text-center text-gray-600">{task.slots}</td>
                      <td className="px-4 py-3 text-center text-gray-600">{task.filled}</td>
                      <td className="px-4 py-3 text-center text-gray-600">{task.completed}</td>
                      <td className="px-4 py-3 text-right font-medium text-gray-800">₱{task.payout}</td>
                      <td className="px-4 py-3 text-gray-500 text-xs">{task.deadline}</td>
                      <td className="px-4 py-3"><span className={`px-2 py-0.5 rounded text-xs font-medium ${cfg.bg} ${cfg.text}`}>{cfg.label}</span></td>
                      <td className="px-4 py-3 space-x-2">
                        <button className="text-xs text-[#1B4F8A] font-medium hover:underline">View</button>
                        {task.status === 'open' && <button className="text-xs text-gray-500 hover:underline">Edit</button>}
                        {task.status !== 'closed' && <button className="text-xs text-red-500 hover:underline">Close</button>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
