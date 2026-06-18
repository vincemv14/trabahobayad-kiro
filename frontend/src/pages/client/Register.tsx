import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Wallet, Loader2 } from 'lucide-react';

const BUSINESS_TYPES = [
  'Bank', 'Fintech Lender', 'SME / Small Business', 'Individual', 'NGO', 'Government Agency',
];

export default function ClientRegister() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    companyName: '', contactPerson: '', email: '', password: '', confirmPassword: '',
    businessType: '', phone: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const update = (field: string, value: string) => setForm({ ...form, [field]: value });

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password !== form.confirmPassword) { setError('Passwords do not match'); return; }
    setError('');
    setLoading(true);
    await new Promise((r) => setTimeout(r, 1000));
    localStorage.setItem('trabahobayad_client', JSON.stringify({ name: form.companyName, email: form.email }));
    setLoading(false);
    navigate('/client/dashboard');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] font-inter flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-6">
          <div className="flex items-center justify-center gap-2 mb-1">
            <div className="w-9 h-9 bg-[#E8A020] rounded-xl flex items-center justify-center">
              <Wallet className="w-4 h-4 text-white" />
            </div>
            <span className="text-lg font-bold text-gray-900">TrabahoBayad</span>
          </div>
          <p className="text-xs text-[#E8A020] font-medium">Client Registration</p>
        </div>

        <form onSubmit={handleRegister} className="bg-white rounded-2xl shadow-sm p-6 space-y-3">
          <Field label="Company / Individual Name" value={form.companyName} onChange={(v) => update('companyName', v)} required />
          <Field label="Contact Person" value={form.contactPerson} onChange={(v) => update('contactPerson', v)} required />
          <Field label="Email" type="email" value={form.email} onChange={(v) => update('email', v)} required />

          <div>
            <label className="text-xs font-medium text-gray-600 mb-1.5 block">Business Type</label>
            <select
              value={form.businessType}
              onChange={(e) => update('businessType', e.target.value)}
              required
              className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#E8A020]/30"
            >
              <option value="">Select type</option>
              {BUSINESS_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>

          <Field label="Phone Number" type="tel" value={form.phone} onChange={(v) => update('phone', v)} placeholder="+63 9XX XXX XXXX" />
          <Field label="Password" type="password" value={form.password} onChange={(v) => update('password', v)} required />
          <Field label="Confirm Password" type="password" value={form.confirmPassword} onChange={(v) => update('confirmPassword', v)} required />

          {error && <p className="text-xs text-red-500">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 bg-[#E8A020] text-white font-semibold rounded-xl hover:bg-[#d4911c] transition-colors disabled:opacity-60 min-h-[48px] flex items-center justify-center gap-2 mt-2"
          >
            {loading && <Loader2 size={16} className="animate-spin" />}
            Mag-register
          </button>
        </form>

        <p className="text-center mt-4 text-sm text-gray-500">
          May account na? <Link to="/client/login" className="text-[#E8A020] font-medium hover:underline">Mag-login</Link>
        </p>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, type = 'text', required = false, placeholder }: {
  label: string; value: string; onChange: (v: string) => void; type?: string; required?: boolean; placeholder?: string;
}) {
  return (
    <div>
      <label className="text-xs font-medium text-gray-600 mb-1.5 block">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required={required}
        className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#E8A020]/30"
      />
    </div>
  );
}
