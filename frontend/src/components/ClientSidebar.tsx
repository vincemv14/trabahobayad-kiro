import { useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Plus, List, Inbox, Wallet, LogOut } from 'lucide-react';

const NAV_ITEMS = [
  { path: '/client/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/client/post-task', label: 'Mag-post ng Task', icon: Plus },
  { path: '/client/tasks', label: 'Aking mga Task', icon: List },
  { path: '/client/submissions', label: 'Mga Submission', icon: Inbox },
  { path: '/client/billing', label: 'Billing', icon: Wallet },
];

export default function ClientSidebar() {
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem('trabahobayad_client');
    navigate('/');
  };

  return (
    <aside className="w-60 bg-white border-r border-gray-200 min-h-screen flex flex-col shrink-0">
      {/* Logo */}
      <div className="px-5 py-5 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-[#E8A020] rounded-lg flex items-center justify-center">
            <Wallet className="w-4 h-4 text-white" />
          </div>
          <div>
            <p className="text-sm font-bold text-gray-900">TrabahoBayad</p>
            <p className="text-[10px] text-[#E8A020] font-medium">Client Portal</p>
          </div>
        </div>
      </div>

      {/* Nav items */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const isActive = location.pathname === item.path;
          const Icon = item.icon;
          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors text-left ${
                isActive
                  ? 'bg-[#E8A020]/10 text-[#E8A020]'
                  : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              <Icon size={18} />
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Logout */}
      <div className="px-3 py-4 border-t border-gray-100">
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-red-500 hover:bg-red-50 transition-colors"
        >
          <LogOut size={18} />
          Mag-logout
        </button>
      </div>
    </aside>
  );
}
