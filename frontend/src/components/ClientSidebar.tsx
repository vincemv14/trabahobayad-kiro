import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Plus, List, Inbox, Wallet, LogOut, Menu, X } from 'lucide-react';

const NAV_ITEMS = [
  { path: '/client/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/client/post-task', label: 'Post Task', icon: Plus },
  { path: '/client/tasks', label: 'Mga Task', icon: List },
  { path: '/client/submissions', label: 'Submissions', icon: Inbox },
  { path: '/client/billing', label: 'Billing', icon: Wallet },
];

export default function ClientSidebar() {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    localStorage.removeItem('trabahobayad_client');
    navigate('/');
  };

  const handleNav = (path: string) => {
    navigate(path);
    setMobileOpen(false);
  };

  return (
    <>
      {/* Mobile hamburger button — fixed top-left */}
      <button
        onClick={() => setMobileOpen(true)}
        className="lg:hidden fixed top-3 left-3 z-50 w-10 h-10 bg-white shadow-md rounded-xl flex items-center justify-center"
      >
        <Menu size={20} className="text-gray-700" />
      </button>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 bg-black/40 z-[70] lg:hidden" onClick={() => setMobileOpen(false)} />
      )}

      {/* Sidebar — hidden on mobile unless open */}
      <aside className={`fixed top-0 left-0 h-full w-64 bg-white border-r border-gray-200 flex flex-col z-[80] transition-transform duration-300 lg:relative lg:translate-x-0 lg:z-auto ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        {/* Close button on mobile */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 lg:justify-start">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-[#E8A020] rounded-lg flex items-center justify-center">
              <Wallet className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="text-sm font-bold text-gray-900">TrabahoBayad</p>
              <p className="text-[10px] text-[#E8A020] font-medium">Client Portal</p>
            </div>
          </div>
          <button onClick={() => setMobileOpen(false)} className="lg:hidden w-8 h-8 flex items-center justify-center">
            <X size={18} className="text-gray-500" />
          </button>
        </div>

        {/* Nav items */}
        <nav className="flex-1 px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const isActive = location.pathname === item.path;
            const Icon = item.icon;
            return (
              <button
                key={item.path}
                onClick={() => handleNav(item.path)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors text-left ${
                  isActive ? 'bg-[#E8A020]/10 text-[#E8A020]' : 'text-gray-600 hover:bg-gray-50'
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
    </>
  );
}
