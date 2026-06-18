import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Wallet, Loader2, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone) { setError('Ilagay ang phone number'); return; }
    setLoading(true); setError('');

    const result = await login(phone, password || phone.slice(-4));
    if (result.success) {
      navigate('/dashboard');
    } else {
      setError(result.error || 'Mali ang numero o password. Subukan ulit.');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] font-inter flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-2 mb-2">
            <div className="w-11 h-11 bg-[#1B4F8A] rounded-xl flex items-center justify-center"><Wallet className="w-5 h-5 text-white" /></div>
            <span className="text-2xl font-bold text-[#1B4F8A]">TrabahoBayad</span>
          </div>
          <p className="text-sm text-gray-500">Mag-login sa iyong account</p>
        </div>

        <form onSubmit={handleLogin} className="bg-white rounded-2xl shadow-sm p-6 space-y-4">
          <div>
            <label className="text-xs font-medium text-gray-600 mb-1.5 block">Numero ng Telepono</label>
            <input type="tel" value={phone} onChange={e => setPhone(e.target.value.replace(/\D/g, '').slice(0, 11))} placeholder="09171234567" required className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm min-h-[44px] focus:outline-none focus:ring-2 focus:ring-[#1B4F8A]/30" />
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 mb-1.5 block">Password (last 4 digits ng account number)</label>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="••••" className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm min-h-[44px] focus:outline-none focus:ring-2 focus:ring-[#1B4F8A]/30" />
          </div>

          {error && <div className="flex items-center gap-2 text-red-600 text-xs"><AlertCircle size={14} />{error}</div>}

          <button type="submit" disabled={loading} className="w-full py-3.5 bg-[#1B4F8A] text-white font-semibold rounded-xl min-h-[48px] flex items-center justify-center gap-2 disabled:opacity-60">
            {loading && <Loader2 size={16} className="animate-spin" />} Mag-login
          </button>
        </form>

        <div className="text-center mt-4 space-y-2">
          <Link to="/onboard" className="text-sm text-[#1B4F8A] font-medium hover:underline">Wala pang account? Mag-register</Link>
          <br /><Link to="/" className="text-xs text-gray-400">← Bumalik sa main page</Link>
        </div>

        {/* Demo hint */}
        <div className="mt-6 bg-gray-50 rounded-xl p-3 text-center">
          <p className="text-[10px] text-gray-400">Demo: 09171234001 / demo123</p>
        </div>
      </div>
    </div>
  );
}
