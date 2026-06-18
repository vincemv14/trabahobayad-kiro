import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, ChevronLeft, Check, Loader2, AlertCircle } from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';

const PROVINCES = ['Metro Manila','Cebu','Davao','Laguna','Bulacan','Cavite','Pampanga','Batangas','Rizal','Pangasinan','Iloilo','Zambales','Nueva Ecija','Tarlac','Quezon','Bataan','Benguet','Leyte','Negros Occidental','Zamboanga'];
const BANKS = ['BDO','BPI','Metrobank','UnionBank','RCBC','Eastwest','CIMB','GCash GLoan','Maya Credit','Acom','RFC','Home Credit','Cebuana','Other'];
const SKILL_TAGS = ['Data Entry','Customer Service','Transcription','Social Media','Content Writing','Delivery','Warehouse','Cleaning','Tutoring','Graphic Design','Video Editing','Virtual Assistant'];
const DEVICE_OPTIONS = [{ value: 'basic_android', label: 'Basic Android' }, { value: 'smartphone', label: 'Smartphone' }, { value: 'laptop', label: 'Laptop' }];

function formatPesoInput(v: string) { const d = v.replace(/[^\d]/g, ''); return d ? Number(d).toLocaleString('en-PH') : ''; }
function parsePeso(v: string) { return Number(v.replace(/[^\d]/g, '')) || 0; }

export default function Onboarding() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Step 1 — Personal
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [province, setProvince] = useState('');

  // Step 2 — Debt
  const [debtDisplay, setDebtDisplay] = useState('');
  const [debtAmount, setDebtAmount] = useState(0);
  const [bankName, setBankName] = useState('');
  const [debtAccountNumber, setDebtAccountNumber] = useState('');
  const [monthlyIncome, setMonthlyIncome] = useState('');

  // Step 3 — Skills
  const [skills, setSkills] = useState<string[]>([]);
  const [customSkillInput, setCustomSkillInput] = useState('');
  const [customSkills, setCustomSkills] = useState<string[]>([]);
  const [hoursPerDay, setHoursPerDay] = useState(4);
  const [deviceType, setDeviceType] = useState('smartphone');

  // Step 4 — Split
  const [splitRatio, setSplitRatio] = useState(0.7);
  const [gcashNumber, setGcashNumber] = useState('');

  const toggleSkill = (s: string) => setSkills(skills.includes(s) ? skills.filter(x => x !== s) : [...skills, s]);
  const handleDebtChange = useCallback((v: string) => { setDebtDisplay(formatPesoInput(v)); setDebtAmount(parsePeso(v)); }, []);

  const addCustomSkill = () => {
    const trimmed = customSkillInput.trim();
    if (trimmed && !customSkills.includes(trimmed)) { setCustomSkills([...customSkills, trimmed]); }
    setCustomSkillInput('');
  };

  const validate = (): boolean => {
    if (step === 1) {
      if (!fullName.trim()) { setError('Ilagay ang buong pangalan'); return false; }
      if (!phone.trim() || phone.length < 11) { setError('Ilagay ang valid na phone number'); return false; }
    }
    if (step === 2) {
      if (debtAmount < 1000) { setError('Minimum na halaga ay ₱1,000'); return false; }
    }
    if (step === 3) {
      if (skills.length === 0 && customSkills.length === 0) { setError('Pumili ng kahit isang kasanayan'); return false; }
    }
    if (step === 4) {
      if (!gcashNumber.trim()) { setError('Kailangan ng GCash/Maya number para sa withdrawal'); return false; }
    }
    setError(''); return true;
  };

  const handleNext = () => { if (validate()) setStep(step + 1); };

  const handleSubmit = async () => {
    if (!validate()) return;
    setSubmitting(true);
    try {
      const body = { fullName, phone, email, province, debtAmount, bankName, debtAccountNumber, monthlyIncome: Number(monthlyIncome) || 0, skills, customSkills, hoursPerDay, deviceType, splitRatio, gcashNumber, password: phone.slice(-4) };
      const res = await fetch(`${API_BASE}/api/auth/register`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json();
      if (data.success && data.token) {
        localStorage.setItem('trabahobayad_token', data.token);
        localStorage.setItem('trabahobayad_profile', JSON.stringify(data.debtor));
        // Clear session storage progress
        sessionStorage.removeItem('onboard_step1');
        sessionStorage.removeItem('onboard_step2');
        sessionStorage.removeItem('onboard_step3');
        sessionStorage.removeItem('onboard_step4');
        navigate('/terms');
      } else { setError(data.error || 'May problema. Subukan muli.'); }
    } catch { setError('Network error. Subukan muli.'); }
    setSubmitting(false);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] font-inter flex flex-col">
      <header className="bg-white shadow-sm px-4 py-4 sticky top-0 z-10">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <h1 className="text-lg font-bold text-[#1B4F8A]">Magrehistro</h1>
          <span className="text-xs text-gray-400 bg-gray-100 px-2 py-1 rounded-full">Step {step}/4</span>
        </div>
      </header>
      <div className="w-full h-1 bg-gray-200"><div className="h-full bg-[#1B4F8A] transition-all duration-300" style={{ width: `${(step / 4) * 100}%` }} /></div>

      <main className="flex-1 px-4 py-6 max-w-md mx-auto w-full">
        <div className="bg-white rounded-2xl shadow-sm p-5 min-h-[340px]">
          {step === 1 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-[#1B4F8A]">Personal na Impormasyon</h2>
              <Input label="Buong Pangalan" value={fullName} onChange={setFullName} required placeholder="Juan Dela Cruz" />
              <Input label="Numero ng Telepono" value={phone} onChange={v => setPhone(v.replace(/[^\d]/g, '').slice(0, 11))} required placeholder="09171234567" type="tel" />
              <Input label="Email Address (opsyonal)" value={email} onChange={setEmail} placeholder="juan@email.com" type="email" />
              <div><label className="text-xs font-medium text-gray-600 mb-1.5 block">Lalawigan / Lungsod</label>
                <select value={province} onChange={e => setProvince(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm min-h-[44px]">
                  <option value="">Pumili</option>{PROVINCES.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-[#1B4F8A]">Impormasyon ng Utang</h2>
              <div>
                <label className="text-xs font-medium text-gray-600 mb-1.5 block">Halaga ng Utang</label>
                <div className="relative"><span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">₱</span>
                  <input type="text" inputMode="numeric" value={debtDisplay} onChange={e => handleDebtChange(e.target.value)} placeholder="1,000 — 10,000,000" className="w-full pl-8 pr-4 py-3 rounded-xl border border-gray-200 text-sm min-h-[44px]" />
                </div>
              </div>
              <div><label className="text-xs font-medium text-gray-600 mb-1.5 block">Pangalan ng Bangko o Nagpautang</label>
                <select value={bankName} onChange={e => setBankName(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm min-h-[44px]">
                  <option value="">Pumili</option>{BANKS.map(b => <option key={b} value={b}>{b}</option>)}
                </select>
              </div>
              <Input label="Account Number ng Utang" value={debtAccountNumber} onChange={setDebtAccountNumber} placeholder="Loan account reference" />
              <Input label="Buwanang Kita (kung mayroon)" value={monthlyIncome} onChange={setMonthlyIncome} placeholder="₱0" type="number" />
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-[#1B4F8A]">Mga Kasanayan</h2>
              <div className="flex flex-wrap gap-2">
                {SKILL_TAGS.map(s => (
                  <button key={s} onClick={() => toggleSkill(s)} className={`px-3 py-2 rounded-lg text-xs font-medium min-h-[40px] ${skills.includes(s) ? 'bg-[#1B4F8A] text-white' : 'bg-gray-100 text-gray-600'}`}>{s}</button>
                ))}
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 mb-1.5 block">May iba pang kakayahan?</label>
                <div className="flex gap-2">
                  <input value={customSkillInput} onChange={e => setCustomSkillInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addCustomSkill(); } }} placeholder="Halimbawa: Photoshop, Electrician" className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-sm min-h-[40px]" />
                  <button onClick={addCustomSkill} className="px-3 py-2 bg-gray-100 text-gray-600 text-xs rounded-xl min-h-[40px]">+</button>
                </div>
                {customSkills.length > 0 && <div className="flex flex-wrap gap-1.5 mt-2">{customSkills.map(s => <span key={s} className="px-2 py-1 bg-[#E8A020]/15 text-[#E8A020] text-[10px] font-medium rounded-lg">{s}</span>)}</div>}
              </div>
              <div><label className="text-xs font-medium text-gray-600 mb-1.5 block">Oras bawat araw ({hoursPerDay}h)</label>
                <input type="range" min={1} max={8} value={hoursPerDay} onChange={e => setHoursPerDay(Number(e.target.value))} className="w-full" />
              </div>
              <div><label className="text-xs font-medium text-gray-600 mb-1.5 block">Device</label>
                <div className="flex gap-2">{DEVICE_OPTIONS.map(d => (
                  <button key={d.value} onClick={() => setDeviceType(d.value)} className={`flex-1 py-2.5 rounded-xl text-xs font-medium min-h-[40px] ${deviceType === d.value ? 'bg-[#1B4F8A] text-white' : 'bg-gray-100 text-gray-600'}`}>{d.label}</button>
                ))}</div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <h2 className="text-lg font-bold text-[#1B4F8A]">Split Preference</h2>
              <div className="space-y-3">
                <button onClick={() => setSplitRatio(0.7)} className={`w-full text-left p-4 rounded-xl border-2 transition-all ${splitRatio === 0.7 ? 'border-[#1B4F8A] bg-[#1B4F8A]/5' : 'border-gray-200'}`}>
                  <p className="text-base font-bold text-gray-900">70/30 — Balanced</p>
                  <p className="text-xs text-gray-500">70% sa utang, 30% para sa iyo · Inirerekomenda</p>
                  {debtAmount > 0 && <p className="text-[10px] text-[#1B4F8A] mt-1">~{Math.ceil(debtAmount / (500 * 0.7 * 30))} buwan para mabayaran (₱500/araw estimate)</p>}
                </button>
                <button onClick={() => setSplitRatio(0.8)} className={`w-full text-left p-4 rounded-xl border-2 transition-all ${splitRatio === 0.8 ? 'border-[#1B4F8A] bg-[#1B4F8A]/5' : 'border-gray-200'}`}>
                  <p className="text-base font-bold text-gray-900">80/20 — Mabilis</p>
                  <p className="text-xs text-gray-500">80% sa utang, 20% para sa iyo · Para sa gustong mas maaga</p>
                  {debtAmount > 0 && <p className="text-[10px] text-[#1B4F8A] mt-1">~{Math.ceil(debtAmount / (500 * 0.8 * 30))} buwan para mabayaran (₱500/araw estimate)</p>}
                </button>
              </div>
              <Input label="Saan namin ipapadala ang iyong bahagi? (GCash/Maya)" value={gcashNumber} onChange={v => setGcashNumber(v.replace(/[^\d]/g, '').slice(0, 11))} required placeholder="09171234567" type="tel" />
            </div>
          )}

          {error && <div className="flex items-center gap-2 mt-4 text-red-600 text-sm"><AlertCircle size={16} />{error}</div>}
        </div>

        <div className="flex gap-3 mt-5">
          {step > 1 && <button onClick={() => { setStep(step - 1); setError(''); }} className="flex-1 flex items-center justify-center gap-1 px-4 py-3.5 rounded-xl border border-gray-200 text-gray-600 font-medium text-sm min-h-[48px]"><ChevronLeft size={18} /> Bumalik</button>}
          {step < 4 ? (
            <button onClick={handleNext} className="flex-1 flex items-center justify-center gap-1 px-4 py-3.5 rounded-xl bg-[#1B4F8A] text-white font-medium text-sm min-h-[48px]">Susunod <ChevronRight size={18} /></button>
          ) : (
            <button onClick={handleSubmit} disabled={submitting} className="flex-1 flex items-center justify-center gap-1 px-4 py-3.5 rounded-xl bg-[#1D9E75] text-white font-semibold text-sm min-h-[48px] disabled:opacity-60">
              {submitting ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} />} {submitting ? 'Isinusumite...' : 'I-submit'}
            </button>
          )}
        </div>
      </main>
    </div>
  );
}

function Input({ label, value, onChange, type = 'text', required = false, placeholder }: { label: string; value: string; onChange: (v: string) => void; type?: string; required?: boolean; placeholder?: string }) {
  return (<div><label className="text-xs font-medium text-gray-600 mb-1.5 block">{label}{required && ' *'}</label><input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} required={required} className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm min-h-[44px] focus:outline-none focus:ring-2 focus:ring-[#1B4F8A]/20" /></div>);
}
