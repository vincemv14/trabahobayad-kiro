import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Wallet, Loader2 } from 'lucide-react';

export default function ClientLogin() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    await new Promise((r) => setTimeout(r, 800));
    localStorage.setItem('trabahobayad_client', JSON.stringify({ name: 'Acme Finance Corp', email }));
    setLoading(false);
    navigate('/client/dashboard');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] font-inter flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-2 mb-2">
            <div className="w-10 h-10 bg-[#E8A020] rounded-xl flex items-center justify-center">
              <Wallet className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-bold text-gray-900">TrabahoBayad</span>
          </div>
          <p className="text-sm text-[#E8A020] font-medium">Client Portal</p>
        </div>

        {/* Form */}
        <form onSubmit={handleLogin} className="bg-white rounded-2xl shadow-sm p-6 space-y-4">
          <div>
            <label className="text-xs font-medium text-gray-600 mb-1.5 block">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              required
              className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#E8A020]/30"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 mb-1.5 block">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#E8A020]/30"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 bg-[#E8A020] text-white font-semibold rounded-xl hover:bg-[#d4911c] transition-colors disabled:opacity-60 min-h-[48px] flex items-center justify-center gap-2"
          >
            {loading && <Loader2 size={16} className="animate-spin" />}
            Mag-login
          </button>
        </form>

        <div className="text-center mt-4 space-y-2">
          <Link to="/client/register" className="text-sm text-[#E8A020] font-medium hover:underline">
            Wala pang account? Mag-register
          </Link>
          <br />
          <Link to="/" className="text-xs text-gray-400 hover:text-gray-600">
            ← Bumalik sa main page
          </Link>
        </div>
      </div>
    </div>
  );
}
