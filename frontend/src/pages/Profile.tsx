import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Edit3, Shield, Bell, Globe, Info, FileText, Lock, LogOut, ChevronRight, X, Check, Briefcase, Clock } from 'lucide-react';
import BottomNav from '../components/BottomNav';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const SKILL_TAGS = ['Data Entry', 'Customer Service', 'Transcription', 'Social Media', 'Content Writing', 'Delivery', 'Warehouse', 'Cleaning', 'Tutoring', 'Graphic Design', 'Video Editing', 'Virtual Assistant'];

interface ProfileData {
  id: string; fullName: string; phone: string; email: string; province: string;
  debtAmount: number; currentBalance: number; withdrawableBalance: number;
  totalGrossEarned: number; totalPaidToDebt: number; totalWithdrawn: number; splitRatio: number;
  skills: string[]; customSkills: string[]; hoursPerDay: number; deviceType: string;
  bankName: string; gcashNumber: string; status: string;
  holidayActive: boolean; holidayDays: number; createdAt: string;
  agreedToTerms: boolean; savingsGoal: number;
}

interface AppEntry { id: string; taskTitle: string; amount: number; status: string; appliedAt: string; }

export default function Profile() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [applications, setApplications] = useState<AppEntry[]>([]);
  const [editingSkills, setEditingSkills] = useState(false);
  const [tempSkills, setTempSkills] = useState<string[]>([]);
  const [notifications, setNotifications] = useState(true);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  // Fetch profile from backend
  useEffect(() => {
    const token = localStorage.getItem('trabahobayad_token');
    if (token) {
      fetch(`${API_BASE}/api/auth/me`, { headers: { Authorization: `Bearer ${token}` } })
        .then(r => r.json())
        .then(data => { if (data.id) setProfile(data); })
        .catch(() => {});
    } else {
      // Fallback to localStorage
      try { const p = localStorage.getItem('trabahobayad_profile'); if (p) setProfile(JSON.parse(p)); } catch {}
    }
  }, []);

  // Fetch applications (active gigs)
  useEffect(() => {
    if (!profile?.id) return;
    fetch(`${API_BASE}/api/applications/debtor/${profile.id}`)
      .then(r => r.json())
      .then(data => { if (data.applications) setApplications(data.applications); })
      .catch(() => {});
  }, [profile?.id]);

  // Save skills
  const handleSaveSkills = async () => {
    if (!profile) return;
    const token = localStorage.getItem('trabahobayad_token');
    await fetch(`${API_BASE}/api/auth/me`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ skills: tempSkills }),
    });
    setProfile({ ...profile, skills: tempSkills });
    // Update localStorage too
    try { const p = localStorage.getItem('trabahobayad_profile'); if (p) { const parsed = JSON.parse(p); parsed.skills = tempSkills; localStorage.setItem('trabahobayad_profile', JSON.stringify(parsed)); } } catch {}
    setEditingSkills(false);
  };

  const handleLogout = () => {
    localStorage.removeItem('trabahobayad_token');
    localStorage.removeItem('trabahobayad_profile');
    localStorage.removeItem('trabahobayad_wallet_txns');
    navigate('/');
  };

  if (!profile) return <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center font-inter"><p className="text-gray-400">Loading...</p></div>;

  const formatPeso = (n: number) => `₱${n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const totalPaid = profile.totalPaidToDebt || 0;
  const percentCleared = profile.debtAmount > 0 ? Math.round((totalPaid / profile.debtAmount) * 100) : 0;
  const maskedPhone = profile.phone ? profile.phone.slice(0, 4) + '****' + profile.phone.slice(-3) : '09XX-XXX-XXXX';
  const memberSince = new Date(profile.createdAt).toLocaleDateString('fil-PH', { year: 'numeric', month: 'long', day: 'numeric' });
  const getInitials = (n: string) => { const p = n.trim().split(' '); return p.length >= 2 ? (p[0][0] + p[1][0]).toUpperCase() : n.slice(0, 2).toUpperCase(); };

  return (
    <div className="min-h-screen bg-[#F8FAFC] font-inter pb-20">
      {/* Header */}
      <div className="bg-white px-4 pt-8 pb-6 text-center border-b border-gray-100">
        <div className="w-20 h-20 bg-[#1B4F8A] rounded-full flex items-center justify-center mx-auto mb-3 shadow-md">
          <span className="text-white text-2xl font-bold">{getInitials(profile.fullName)}</span>
        </div>
        <h1 className="text-xl font-bold text-gray-900">{profile.fullName}</h1>
        <p className="text-sm text-gray-500 mt-0.5">{maskedPhone}</p>
        <p className="text-xs text-gray-400 mt-1">Miyembro simula {memberSince}</p>
        {profile.agreedToTerms && <span className="inline-block mt-2 text-[10px] bg-[#1D9E75]/10 text-[#1D9E75] px-2 py-0.5 rounded-full font-medium">Verified ✓</span>}
      </div>

      <main className="max-w-md mx-auto px-4 py-4 space-y-4">
        {/* Skills Section */}
        <div className="bg-white rounded-2xl shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-gray-700">Aking mga Kakayahan</h2>
            <button onClick={() => { setTempSkills([...profile.skills]); setEditingSkills(true); }} className="text-xs text-[#1B4F8A] font-medium min-h-[32px]">Mag-edit</button>
          </div>
          {profile.skills.length > 0 ? (
            <div className="flex flex-wrap gap-2">{profile.skills.map(s => <span key={s} className="px-3 py-1.5 bg-[#1B4F8A] text-white text-xs font-medium rounded-lg">{s}</span>)}</div>
          ) : <p className="text-xs text-gray-400">Wala pang napiling kasanayan.</p>}
          {profile.customSkills && profile.customSkills.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">{profile.customSkills.map(s => <span key={s} className="px-2 py-1 bg-[#E8A020]/15 text-[#E8A020] text-[10px] font-medium rounded-lg">{s}</span>)}</div>
          )}
        </div>

        {/* Debt Summary — synced with dashboard */}
        <div className="bg-white rounded-2xl shadow-sm p-5">
          <h2 className="text-sm font-semibold text-gray-700 mb-4">Buod ng Utang</h2>
          <div className="grid grid-cols-2 gap-3">
            <StatBox label="Orihinal na Utang" value={formatPeso(profile.debtAmount)} />
            <StatBox label="Kasalukuyang Balanse" value={formatPeso(profile.currentBalance)} />
            <StatBox label="Kabuuang Nabayaran" value={formatPeso(totalPaid)} highlight />
            <StatBox label="Na-withdraw" value={formatPeso(profile.totalWithdrawn || 0)} />
            <div className="bg-[#F8FAFC] rounded-xl p-3 col-span-2">
              <p className="text-[10px] text-gray-500 mb-1">Porsyento ng Natapat</p>
              <p className="text-sm font-bold text-gray-800">{percentCleared}%</p>
              <div className="w-full h-1.5 bg-gray-200 rounded-full mt-1.5 overflow-hidden">
                <div className="h-full bg-[#1D9E75] rounded-full transition-all" style={{ width: `${percentCleared}%` }} />
              </div>
            </div>
          </div>
        </div>

        {/* Split Preference */}
        <div className="bg-white rounded-2xl shadow-sm p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-gray-700">Kagustuhan sa Paghahati</h2>
              <p className="text-2xl font-extrabold text-[#1B4F8A] mt-1">{Math.round(profile.splitRatio * 100)}/{Math.round((1 - profile.splitRatio) * 100)}</p>
              <p className="text-xs text-gray-500 mt-0.5">{Math.round(profile.splitRatio * 100)}% sa utang · {Math.round((1 - profile.splitRatio) * 100)}% para sa iyo</p>
            </div>
            <button onClick={() => navigate('/wallet')} className="px-3 py-1.5 bg-gray-100 text-gray-600 text-xs font-medium rounded-lg min-h-[36px]">Baguhin</button>
          </div>
        </div>

        {/* Active Gig Applications / Transactions */}
        <div className="bg-white rounded-2xl shadow-sm p-5">
          <h2 className="text-sm font-semibold text-gray-700 mb-3">Mga Aktibong Gig</h2>
          {applications.length === 0 ? (
            <div className="flex flex-col items-center py-4 text-center">
              <Briefcase size={24} className="text-gray-300 mb-2" />
              <p className="text-xs text-gray-400">Wala pang gig application. Mag-browse ng gigs para magsimula.</p>
              <button onClick={() => navigate('/gigs')} className="mt-2 text-xs text-[#1B4F8A] font-medium">Tingnan ang Gigs →</button>
            </div>
          ) : (
            <div className="space-y-2">
              {applications.slice(0, 5).map(app => (
                <div key={app.id} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-gray-800 truncate">{app.taskTitle}</p>
                    <p className="text-[10px] text-gray-400 flex items-center gap-1"><Clock size={9} />{new Date(app.appliedAt).toLocaleDateString('fil-PH')}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#E8A020]">₱{app.amount}</span>
                    <AppStatusBadge status={app.status} />
                  </div>
                </div>
              ))}
              {applications.length > 5 && <button onClick={() => navigate('/gigs')} className="text-xs text-[#1B4F8A] font-medium w-full text-center pt-2">Tingnan lahat ({applications.length}) →</button>}
            </div>
          )}
        </div>

        {/* Collection Holiday */}
        {profile.holidayActive ? (
          <div className="flex items-center gap-3 bg-[#1D9E75]/10 border border-[#1D9E75]/30 rounded-2xl px-4 py-3">
            <Shield size={20} className="text-[#1D9E75] flex-shrink-0" />
            <div>
              <p className="text-sm font-semibold text-[#1D9E75]">Collection Holiday — Aktibo</p>
              <p className="text-xs text-[#1D9E75]/70">{profile.holidayDays || 30} araw na natitira</p>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3 bg-gray-100 border border-gray-200 rounded-2xl px-4 py-3">
            <Shield size={20} className="text-gray-400 flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-gray-600">Hindi pa aktibo</p>
              <p className="text-xs text-gray-400">Kumpletuhin ang isang gig para ma-activate</p>
            </div>
          </div>
        )}

        {/* Settings */}
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          <h2 className="text-sm font-semibold text-gray-700 px-5 pt-5 pb-2">Mga Setting</h2>
          <SettingToggle icon={<Bell size={18} className="text-gray-500" />} label="Mga Notipikasyon" enabled={notifications} onToggle={() => setNotifications(!notifications)} />
          <SettingLink icon={<FileText size={18} className="text-gray-500" />} label="Mga Tuntunin at Kasunduan" onClick={() => navigate('/terms')} />
          <SettingLink icon={<Lock size={18} className="text-gray-500" />} label="Patakaran sa Privacy" onClick={() => {}} />
          <SettingLink icon={<Info size={18} className="text-gray-500" />} label="Tungkol sa TrabahoBayad" onClick={() => {}} />
        </div>

        {/* Logout */}
        <div className="pt-2 pb-4">
          {!showLogoutConfirm ? (
            <button onClick={() => setShowLogoutConfirm(true)} className="w-full flex items-center justify-center gap-2 py-3 text-red-500 text-sm font-medium min-h-[44px] hover:bg-red-50 rounded-xl transition-colors">
              <LogOut size={16} /> Mag-logout
            </button>
          ) : (
            <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-center space-y-3">
              <p className="text-sm text-red-700 font-medium">Sigurado ka bang mag-lo-logout?</p>
              <div className="flex gap-2">
                <button onClick={() => setShowLogoutConfirm(false)} className="flex-1 py-2.5 bg-white border border-gray-200 text-gray-600 text-sm font-medium rounded-xl min-h-[44px]">Hindi</button>
                <button onClick={handleLogout} className="flex-1 py-2.5 bg-red-500 text-white text-sm font-medium rounded-xl min-h-[44px]">Oo, Logout</button>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Edit Skills Modal */}
      {editingSkills && (
        <>
          <div className="fixed inset-0 bg-black/40 z-40" onClick={() => setEditingSkills(false)} />
          <div className="fixed bottom-0 left-0 right-0 z-50 animate-[slideUp_0.3s_ease-out] md:inset-0 md:flex md:items-center md:justify-center">
            <div className="bg-white rounded-t-3xl md:rounded-2xl shadow-2xl px-5 pt-4 pb-6 max-h-[80vh] md:max-w-md md:w-full overflow-y-auto">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-gray-900">I-edit ang mga Kasanayan</h2>
                <button onClick={() => setEditingSkills(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-gray-100"><X size={16} /></button>
              </div>
              <p className="text-xs text-gray-500 mb-3">Pumili ng 1-12 skills</p>
              <div className="flex flex-wrap gap-2 mb-5">
                {SKILL_TAGS.map(s => (
                  <button key={s} onClick={() => {
                    if (tempSkills.includes(s)) setTempSkills(tempSkills.filter(x => x !== s));
                    else if (tempSkills.length < 12) setTempSkills([...tempSkills, s]);
                  }} className={`px-3 py-2 rounded-lg text-xs font-medium min-h-[40px] transition-all ${tempSkills.includes(s) ? 'bg-[#1B4F8A] text-white' : 'bg-gray-100 text-gray-600'}`}>
                    {s}
                  </button>
                ))}
              </div>
              <p className="text-xs text-gray-400 mb-4">{tempSkills.length}/12 napili</p>
              <button onClick={handleSaveSkills} disabled={tempSkills.length === 0} className="w-full py-3.5 bg-[#1B4F8A] text-white font-semibold rounded-xl min-h-[48px] disabled:opacity-50 flex items-center justify-center gap-2">
                <Check size={16} /> I-save ang Skills
              </button>
            </div>
          </div>
        </>
      )}

      <BottomNav />
    </div>
  );
}

function StatBox({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={`rounded-xl p-3 ${highlight ? 'bg-[#1D9E75]/5' : 'bg-[#F8FAFC]'}`}>
      <p className="text-[10px] text-gray-500 mb-0.5">{label}</p>
      <p className={`text-sm font-bold ${highlight ? 'text-[#1D9E75]' : 'text-gray-800'}`}>{value}</p>
    </div>
  );
}

function AppStatusBadge({ status }: { status: string }) {
  const cfg: Record<string, { bg: string; label: string }> = {
    pending: { bg: 'bg-gray-100 text-gray-600', label: 'Pending' },
    approved: { bg: 'bg-[#1D9E75]/10 text-[#1D9E75]', label: 'Approved' },
    rejected: { bg: 'bg-red-50 text-red-600', label: 'Rejected' },
    in_progress: { bg: 'bg-[#E8A020]/10 text-[#E8A020]', label: 'In Progress' },
    submitted: { bg: 'bg-[#1B4F8A]/10 text-[#1B4F8A]', label: 'Submitted' },
    completed: { bg: 'bg-amber-50 text-amber-700', label: 'Done ✓' },
  };
  const c = cfg[status] || cfg.pending;
  return <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded ${c.bg}`}>{c.label}</span>;
}

function SettingToggle({ icon, label, enabled, onToggle }: { icon: React.ReactNode; label: string; enabled: boolean; onToggle: () => void }) {
  return (
    <div className="flex items-center justify-between px-5 py-3 border-t border-gray-50">
      <div className="flex items-center gap-3">{icon}<span className="text-sm text-gray-700">{label}</span></div>
      <button onClick={onToggle} className={`w-11 h-6 rounded-full transition-colors relative ${enabled ? 'bg-[#1B4F8A]' : 'bg-gray-300'}`}>
        <div className={`w-5 h-5 bg-white rounded-full shadow absolute top-0.5 transition-transform ${enabled ? 'translate-x-[22px]' : 'translate-x-0.5'}`} />
      </button>
    </div>
  );
}

function SettingLink({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="w-full flex items-center justify-between px-5 py-3 border-t border-gray-50 hover:bg-gray-50 transition-colors min-h-[44px]">
      <div className="flex items-center gap-3">{icon}<span className="text-sm text-gray-700">{label}</span></div>
      <ChevronRight size={16} className="text-gray-400" />
    </button>
  );
}
