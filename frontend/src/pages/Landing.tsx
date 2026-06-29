import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Wallet, PieChart, CheckCircle, ArrowRight, User, Building2, Briefcase } from 'lucide-react';

export default function Landing() {
  const navigate = useNavigate();
  const [showSplash, setShowSplash] = useState(true);

  // Show splash for 2.5 seconds then transition to main landing
  useEffect(() => {
    const timer = setTimeout(() => setShowSplash(false), 2500);
    return () => clearTimeout(timer);
  }, []);

  // SPLASH SCREEN — Logo + App Name + Tagline only
  if (showSplash) {
    return (
      <div className="min-h-screen bg-[#1B4F8A] font-inter flex flex-col items-center justify-center px-6 animate-[fadeIn_0.5s_ease-out]">
        <div className="w-20 h-20 bg-white/20 rounded-2xl flex items-center justify-center mb-6 shadow-lg">
          <Wallet className="w-10 h-10 text-white" />
        </div>
        <h1 className="text-3xl font-extrabold text-white tracking-tight mb-2">TrabahoBayad</h1>
        <p className="text-xl font-bold text-white/90 tracking-wide">Earn. Split. Clear.</p>
        <div className="mt-8 flex gap-1.5">
          <div className="w-2 h-2 bg-white/60 rounded-full animate-pulse" />
          <div className="w-2 h-2 bg-white/40 rounded-full animate-pulse" style={{ animationDelay: '0.2s' }} />
          <div className="w-2 h-2 bg-white/20 rounded-full animate-pulse" style={{ animationDelay: '0.4s' }} />
        </div>
      </div>
    );
  }

  // MAIN LANDING PAGE
  return (
    <div className="min-h-screen bg-[#F8FAFC] font-inter flex flex-col items-center px-6 py-10 overflow-x-hidden animate-[fadeIn_0.4s_ease-out]">
      {/* Brand */}
      <div className="flex items-center gap-2.5 mb-8">
        <div className="w-11 h-11 bg-[#1B4F8A] rounded-xl flex items-center justify-center shadow-md">
          <Wallet className="w-5 h-5 text-white" />
        </div>
        <span className="text-2xl font-bold text-[#1B4F8A] tracking-tight">TrabahoBayad</span>
      </div>

      {/* Tagline */}
      <h1 className="text-[30px] font-extrabold text-[#1B4F8A] text-center leading-tight mb-3">
        Earn. Split. Clear.
      </h1>
      <p className="text-gray-500 text-center text-sm max-w-[300px] mb-8 leading-relaxed">
        Kumita sa mga gig, awtomatikong magbayad ng utang, at maging malaya sa financial stress.
      </p>

      {/* 3-Step Flow */}
      <div className="flex items-center gap-3 mb-10">
        <FlowStep icon={<Wallet size={18} />} label="Earn" color="bg-[#E8A020]/15 text-[#E8A020]" />
        <ArrowRight size={14} className="text-gray-300" />
        <FlowStep icon={<PieChart size={18} />} label="Split" color="bg-[#1B4F8A]/10 text-[#1B4F8A]" />
        <ArrowRight size={14} className="text-gray-300" />
        <FlowStep icon={<CheckCircle size={18} />} label="Clear" color="bg-[#1D9E75]/10 text-[#1D9E75]" />
      </div>

      {/* Role Selector Cards */}
      <div className="w-full max-w-[360px] space-y-3 mb-8">
        <RoleCard
          icon={<User size={22} className="text-[#1B4F8A]" />}
          title="Ako ay Debtor"
          description="Kumita at magbayad ng utang sa pamamagitan ng mga gig"
          color="border-[#1B4F8A]/20 hover:border-[#1B4F8A]"
          onClick={() => navigate('/login')}
        />
        <RoleCard
          icon={<Briefcase size={22} className="text-[#E8A020]" />}
          title="Ako ay Client / Employer"
          description="Mag-post ng tasks at magbayad ng workers"
          color="border-[#E8A020]/20 hover:border-[#E8A020]"
          onClick={() => navigate('/client/login')}
        />
        <RoleCard
          icon={<Building2 size={22} className="text-[#1D9E75]" />}
          title="Ako ay Ahensya"
          description="I-monitor ang portfolio recovery ng mga debtor"
          color="border-[#1D9E75]/20 hover:border-[#1D9E75]"
          onClick={() => navigate('/agency')}
        />
      </div>

      <p className="text-[11px] text-gray-400 text-center">
        Walang bayad. Walang hidden fees. Para sa mga Pilipino.
      </p>
    </div>
  );
}

function FlowStep({ icon, label, color }: { icon: React.ReactNode; label: string; color: string }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${color}`}>{icon}</div>
      <span className="text-[10px] font-semibold text-gray-600">{label}</span>
    </div>
  );
}

function RoleCard({ icon, title, description, color, onClick }: {
  icon: React.ReactNode; title: string; description: string; color: string; onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-4 p-4 bg-white rounded-2xl border-2 shadow-sm transition-all active:scale-[0.98] min-h-[72px] text-left ${color}`}
    >
      <div className="w-11 h-11 bg-gray-50 rounded-xl flex items-center justify-center shrink-0">{icon}</div>
      <div>
        <p className="text-sm font-bold text-gray-900">{title}</p>
        <p className="text-xs text-gray-500">{description}</p>
      </div>
      <ArrowRight size={16} className="text-gray-300 ml-auto shrink-0" />
    </button>
  );
}
