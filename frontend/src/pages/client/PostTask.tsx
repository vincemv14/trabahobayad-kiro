import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Star } from 'lucide-react';
import ClientSidebar from '../../components/ClientSidebar';

const CATEGORIES = [
  'Data Entry', 'Transcription', 'Content Writing', 'Image Annotation',
  'Survey', 'Translation', 'Customer Support', 'Graphic Design', 'Other',
];

const SKILL_OPTIONS = [
  'Data Entry', 'Customer Service', 'Transcription', 'Social Media', 'Content Writing',
  'Delivery', 'Warehouse', 'Cleaning', 'Tutoring', 'Graphic Design', 'Video Editing', 'Virtual Assistant',
];

const TIME_OPTIONS = ['30 mins', '1 hour', '2-3 hours', 'Half day', 'Full day'];
const FORMAT_OPTIONS = ['Text Response', 'File Upload', 'Screenshot', 'URL Link'];

export default function PostTask() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: '', description: '', category: '', payout: 0, slots: 1,
    estimatedTime: '', submissionFormat: '', deadline: '',
  });
  const [skills, setSkills] = useState<string[]>([]);
  const [toast, setToast] = useState(false);

  const update = (field: string, value: string | number) => setForm({ ...form, [field]: value });
  const toggleSkill = (s: string) => {
    setSkills(skills.includes(s) ? skills.filter((x) => x !== s) : [...skills, s]);
  };

  const totalCost = form.payout * form.slots;
  const [posted, setPosted] = useState(false);
  const [postedGig, setPostedGig] = useState<{ title: string; category: string; mappedTab: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:3000'}/api/client/tasks`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: form.title, description: form.description, category: form.category, requiredSkills: skills, payoutAmount: form.payout, payoutSpeed: form.estimatedTime, slots: form.slots, estimatedTime: form.estimatedTime, submissionFormat: form.submissionFormat, deadline: form.deadline, clientId: 'demo-client' }),
      });
      const data = await res.json();
      if (data.success) {
        setPosted(true);
        setPostedGig({ title: form.title, category: form.category, mappedTab: data.mappedTab || 'Online Tasks' });
      }
    } catch { setToast(true); setTimeout(() => setToast(false), 3000); }
  };

  return (
    <div className="lg:flex min-h-screen bg-[#F8FAFC] font-inter">
      <ClientSidebar />
      <main className="flex-1 p-4 pt-16 lg:pt-8 lg:p-8 max-w-5xl overflow-x-hidden">
        {/* Success Screen */}
        {posted && postedGig ? (
          <div className="max-w-md mx-auto text-center py-12">
            <div className="w-16 h-16 bg-[#1D9E75]/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <Star className="w-8 h-8 text-[#1D9E75]" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">Na-post na! ✓</h2>
            <p className="text-sm text-gray-600 mb-6">
              Nakikita na ito ng mga debtor sa <strong className="text-[#1B4F8A]">{postedGig.mappedTab}</strong> tab ng kanilang gig feed.
            </p>
            {/* Preview card */}
            <div className="bg-white border border-gray-200 rounded-2xl p-4 text-left mb-6">
              <h3 className="text-sm font-bold text-gray-900">{postedGig.title}</h3>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-[10px] bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">{postedGig.category}</span>
                <span className="text-sm font-bold text-[#E8A020]">₱{form.payout}</span>
              </div>
              <p className="text-xs text-gray-500 mt-2 line-clamp-2">{form.description}</p>
              <p className="text-[10px] text-gray-400 mt-2">Applicants: 0 · Status: Bukas</p>
            </div>
            <div className="flex gap-3">
              <button onClick={() => navigate('/client/tasks')} className="flex-1 py-3 bg-[#E8A020] text-white font-semibold rounded-xl">Tingnan sa Tasks</button>
              <button onClick={() => { setPosted(false); setPostedGig(null); }} className="flex-1 py-3 border border-gray-200 text-gray-600 font-medium rounded-xl">Post Isa Pa</button>
            </div>
          </div>
        ) : (
        <>
        <h1 className="text-xl font-bold text-gray-900 mb-6">Mag-post ng Bagong Task</h1>

        {toast && (
          <div className="fixed top-6 right-6 z-50 bg-[#1D9E75] text-white px-5 py-3 rounded-xl shadow-lg text-sm font-medium animate-[slideDown_0.3s_ease-out]">
            Na-post na! Makikita ito ng mga worker sa loob ng ilang minuto. ✓
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Form */}
          <form onSubmit={handleSubmit} className="lg:col-span-2 bg-white rounded-2xl border border-gray-200 p-6 space-y-4">
            <Field label="Task Title" value={form.title} onChange={(v) => update('title', v)} required placeholder="e.g. Data Entry — 50 Product Listings" />

            <div>
              <label className="text-xs font-medium text-gray-600 mb-1.5 block">Task Description</label>
              <textarea
                value={form.description}
                onChange={(e) => update('description', e.target.value)}
                required
                rows={4}
                placeholder="Detailed instructions for the worker..."
                className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#E8A020]/30 resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium text-gray-600 mb-1.5 block">Task Category</label>
                <select value={form.category} onChange={(e) => update('category', e.target.value)} required className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#E8A020]/30">
                  <option value="">Select</option>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 mb-1.5 block">Estimated Time</label>
                <select value={form.estimatedTime} onChange={(e) => update('estimatedTime', e.target.value)} className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#E8A020]/30">
                  <option value="">Select</option>
                  {TIME_OPTIONS.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-gray-600 mb-1.5 block">Required Skills</label>
              <div className="flex flex-wrap gap-2">
                {SKILL_OPTIONS.map((s) => (
                  <button key={s} type="button" onClick={() => toggleSkill(s)} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${skills.includes(s) ? 'bg-[#E8A020] text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="text-xs font-medium text-gray-600 mb-1.5 block">Payout per Task (₱)</label>
                <input type="number" min={50} value={form.payout || ''} onChange={(e) => update('payout', Number(e.target.value))} required placeholder="Min ₱50" className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#E8A020]/30" />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 mb-1.5 block">Number of Slots</label>
                <input type="number" min={1} value={form.slots} onChange={(e) => update('slots', Number(e.target.value))} className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#E8A020]/30" />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 mb-1.5 block">Submission Format</label>
                <select value={form.submissionFormat} onChange={(e) => update('submissionFormat', e.target.value)} className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#E8A020]/30">
                  <option value="">Select</option>
                  {FORMAT_OPTIONS.map((f) => <option key={f} value={f}>{f}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-gray-600 mb-1.5 block">Deadline</label>
              <input type="date" value={form.deadline} onChange={(e) => update('deadline', e.target.value)} className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#E8A020]/30" />
            </div>

            {/* Total cost */}
            <div className="bg-[#E8A020]/5 border border-[#E8A020]/20 rounded-xl p-4 text-center">
              <p className="text-xs text-gray-600">Total Cost: Payout × Slots</p>
              <p className="text-xl font-extrabold text-[#E8A020]">₱{totalCost.toLocaleString('en-PH')}</p>
            </div>

            <button type="submit" className="w-full py-4 bg-[#E8A020] text-white font-semibold text-base rounded-xl hover:bg-[#d4911c] transition-colors min-h-[52px]">
              I-post ang Task
            </button>
          </form>

          {/* Live Preview */}
          <div className="bg-white rounded-2xl border border-gray-200 p-5 h-fit sticky top-8">
            <h3 className="text-xs font-semibold text-gray-500 uppercase mb-3">Preview — How workers see it</h3>
            <div className="border border-gray-100 rounded-xl p-4">
              <div className="flex items-start justify-between mb-2">
                <h4 className="text-sm font-bold text-gray-900">{form.title || 'Task Title'}</h4>
                <span className="flex items-center gap-0.5 px-2 py-0.5 bg-[#1D9E75]/10 text-[#1D9E75] text-[10px] font-bold rounded"><Star size={10} />87%</span>
              </div>
              <p className="text-xs text-gray-500 mb-2 line-clamp-2">{form.description || 'Task description will appear here...'}</p>
              <div className="flex items-center gap-2 mb-2">
                {form.category && <span className="text-[10px] bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">{form.category}</span>}
                {form.estimatedTime && <span className="text-[10px] text-gray-400">~{form.estimatedTime}</span>}
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#E8A020]">₱{(form.payout || 0).toLocaleString('en-PH')}/task</span>
                <span className="text-[10px] text-gray-400">{form.slots} slot{form.slots > 1 ? 's' : ''}</span>
              </div>
            </div>
          </div>
        </div>
        </>
        )}
      </main>
    </div>
  );
}

function Field({ label, value, onChange, type = 'text', required = false, placeholder }: {
  label: string; value: string; onChange: (v: string) => void; type?: string; required?: boolean; placeholder?: string;
}) {
  return (
    <div>
      <label className="text-xs font-medium text-gray-600 mb-1.5 block">{label}</label>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} required={required} placeholder={placeholder} className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#E8A020]/30" />
    </div>
  );
}
