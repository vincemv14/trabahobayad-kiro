import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle, Shield } from 'lucide-react';

export default function Terms() {
  const navigate = useNavigate();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrolledToBottom, setScrolledToBottom] = useState(false);
  const [checks, setChecks] = useState([false, false, false, false]);
  const [accepted, setAccepted] = useState(false);

  // Track scroll position
  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
    if (atBottom) setScrolledToBottom(true);
  };

  const allChecked = checks.every(Boolean);
  const toggleCheck = (i: number) => {
    if (!scrolledToBottom) return;
    setChecks(prev => prev.map((v, idx) => idx === i ? !v : v));
  };

  const handleAccept = () => {
    // Save to localStorage
    const profile = localStorage.getItem('trabahobayad_profile');
    if (profile) {
      try {
        const parsed = JSON.parse(profile);
        parsed.agreedToTerms = true;
        parsed.termsAgreedAt = new Date().toISOString();
        parsed.termsVersion = '1.0';
        localStorage.setItem('trabahobayad_profile', JSON.stringify(parsed));
      } catch {}
    } else {
      localStorage.setItem('trabahobayad_terms', JSON.stringify({ agreed: true, at: new Date().toISOString(), version: '1.0' }));
    }
    setAccepted(true);
    setTimeout(() => navigate('/holiday'), 1500);
  };

  // Success animation
  if (accepted) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] font-inter flex flex-col items-center justify-center px-6">
        <div className="w-20 h-20 bg-[#1D9E75]/10 rounded-full flex items-center justify-center mb-4 animate-pulse">
          <CheckCircle size={40} className="text-[#1D9E75]" />
        </div>
        <h1 className="text-xl font-bold text-[#1D9E75] mb-2">Salamat!</h1>
        <p className="text-sm text-gray-600">Welcome sa TrabahoBayad. Redirecting...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] font-inter flex flex-col">
      {/* Header */}
      <header className="bg-white px-4 py-5 border-b border-gray-100 text-center shrink-0">
        <div className="flex items-center justify-center gap-2 mb-1">
          <Shield size={22} className="text-[#1B4F8A]" />
          <h1 className="text-xl font-bold text-[#1B4F8A]">Mga Tuntunin at Kasunduan</h1>
        </div>
        <p className="text-xs text-gray-500">Basahin nang mabuti bago sumang-ayon</p>
      </header>

      {/* Scrollable Terms Content */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-4 py-5 max-w-lg mx-auto w-full"
        style={{ maxHeight: 'calc(100vh - 320px)' }}
      >
        <Section num={1} title="TUNGKOL SA TRABAHABAYAD">
          Ang TrabahoBayad ay isang plataporma na tumutulong sa mga may utang na kumita ng pera sa pamamagitan ng mga gig tasks, at awtomatikong nagre-ruta ng bahagi ng kanilang kita para mabayaran ang kanilang utang nang may dignidad.
        </Section>

        <Section num={2} title="KASUNDUAN SA PAGHAHATI NG KITA" highlight>
          Sa paggamit ng TrabahoBayad, sumasang-ayon ka na:
          {'\n\n'}• Ang 70% (o 80% kung pipiliin mo) ng bawat kita mo mula sa gig tasks ay AWTOMATIKONG mapupunta sa iyong utang account
          {'\n\n'}• Ang 30% (o 20%) ng iyong kita ang mapupunta sa iyong TrabahoBayad wallet
          {'\n\n'}• Mangyayari ang paghahating ito BAGO pa man makatanggap ng pera ang iyong personal na GCash o bank account
          {'\n\n'}• Maaari mong baguhin ang ratio (70/30 o 80/20) sa iyong settings kahit kailan
          {'\n\n'}• Minimum withdrawal: PHP 100
        </Section>

        <Section num={3} title="COLLECTION HOLIDAY">
          Sa sandaling makumpleto ang iyong unang gig task:
          {'\n\n'}• Ang lahat ng collection calls, SMS, at legal notices ay pansamantalang ihihinto
          {'\n\n'}• Aktibo ang Collection Holiday habang aktibo kang kumikita sa platform
          {'\n\n'}• Mag-e-expire pagkatapos ng 30 araw ng walang aktibidad
        </Section>

        <Section num={4} title="PRIVACY AT DATA">
          • Protektado ang iyong personal na impormasyon ayon sa Data Privacy Act (RA 10173)
          {'\n\n'}• Hindi malalaman ng mga kliyente ang iyong tunay na pangalan — ikaw ay magiging Worker #XXXX lamang
          {'\n\n'}• Ang iyong debt information ay confidential at hindi ibabahagi
        </Section>

        <Section num={5} title="APPLICATION AT APPROVAL">
          • Hindi garantisado ang pag-apruba sa bawat gig application
          {'\n\n'}• Ang kliyente ang magpapasya kung sino ang tatanggapin para sa kanilang task
          {'\n\n'}• Maaaring tanggihan ang application nang walang ibinibigay na dahilan
        </Section>

        <div className="h-8" /> {/* Bottom padding for scroll detection */}
      </div>

      {/* Scroll hint */}
      {!scrolledToBottom && (
        <div className="text-center py-2 bg-amber-50 border-t border-amber-200">
          <p className="text-xs text-amber-700 font-medium">↓ Basahin ang lahat para ma-activate ang mga checkbox ↓</p>
        </div>
      )}

      {/* Checkboxes + Button */}
      <div className="bg-white border-t border-gray-200 px-4 py-4 shrink-0">
        <div className="max-w-lg mx-auto space-y-3">
          <CheckItem idx={0} checked={checks[0]} onToggle={() => toggleCheck(0)} disabled={!scrolledToBottom}>
            Nabasa ko at nauunawaan ko ang lahat ng Tuntunin at Kasunduan
          </CheckItem>
          <CheckItem idx={1} checked={checks[1]} onToggle={() => toggleCheck(1)} disabled={!scrolledToBottom}>
            Sumasang-ayon ako sa Split Payment — ang 70% ng aking kita ay awtomatikong mapupunta sa aking utang
          </CheckItem>
          <CheckItem idx={2} checked={checks[2]} onToggle={() => toggleCheck(2)} disabled={!scrolledToBottom}>
            Nauunawaan ko ang Collection Holiday terms
          </CheckItem>
          <CheckItem idx={3} checked={checks[3]} onToggle={() => toggleCheck(3)} disabled={!scrolledToBottom}>
            Sumasang-ayon ako sa Privacy Policy ng TrabahoBayad
          </CheckItem>

          <button
            onClick={handleAccept}
            disabled={!allChecked}
            className={`w-full py-4 rounded-2xl font-semibold text-base min-h-[56px] transition-all ${allChecked ? 'bg-[#1B4F8A] text-white hover:bg-[#163f6e]' : 'bg-gray-200 text-gray-400 cursor-not-allowed'}`}
          >
            Sumang-ayon at Magpatuloy
          </button>
        </div>
      </div>
    </div>
  );
}

function Section({ num, title, highlight, children }: { num: number; title: string; highlight?: boolean; children: React.ReactNode }) {
  return (
    <div className={`mb-5 p-4 rounded-2xl ${highlight ? 'bg-[#1B4F8A]/5 border border-[#1B4F8A]/20' : 'bg-white border border-gray-100'}`}>
      <h3 className="text-sm font-bold text-gray-800 mb-2">
        <span className="inline-flex items-center justify-center w-5 h-5 bg-[#1B4F8A] text-white text-[10px] rounded-full mr-2">{num}</span>
        {title}
      </h3>
      <p className="text-xs text-gray-600 leading-relaxed whitespace-pre-line">{children}</p>
    </div>
  );
}

function CheckItem({ idx, checked, onToggle, disabled, children }: { idx: number; checked: boolean; onToggle: () => void; disabled: boolean; children: React.ReactNode }) {
  return (
    <label className={`flex items-start gap-3 cursor-pointer min-h-[44px] ${disabled ? 'opacity-40' : ''}`}>
      <input
        type="checkbox"
        checked={checked}
        onChange={onToggle}
        disabled={disabled}
        className="w-5 h-5 rounded border-gray-300 text-[#1B4F8A] focus:ring-[#1B4F8A] mt-0.5 shrink-0"
      />
      <span className="text-xs text-gray-700 leading-relaxed">{children}</span>
    </label>
  );
}
