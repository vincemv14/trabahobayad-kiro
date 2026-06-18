import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, PartyPopper } from 'lucide-react';

export default function Holiday() {
  const navigate = useNavigate();
  const [showContent, setShowContent] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);

  useEffect(() => {
    // Staggered animations
    setTimeout(() => setShowContent(true), 300);
    setTimeout(() => setShowConfetti(true), 800);
  }, []);

  return (
    <div className="min-h-screen bg-[#1D9E75] font-inter flex flex-col items-center justify-center px-6 relative overflow-hidden">
      {/* Confetti particles */}
      {showConfetti && (
        <div className="absolute inset-0 pointer-events-none">
          {Array.from({ length: 30 }).map((_, i) => (
            <div
              key={i}
              className="absolute w-2 h-2 rounded-full animate-bounce"
              style={{
                left: `${Math.random() * 100}%`,
                top: `${Math.random() * 100}%`,
                backgroundColor: ['#FFD700', '#FF6B6B', '#4ECDC4', '#FFF', '#E8A020'][i % 5],
                animationDelay: `${Math.random() * 2}s`,
                animationDuration: `${1.5 + Math.random() * 2}s`,
                opacity: 0.8,
              }}
            />
          ))}
        </div>
      )}

      {/* Content */}
      <div className={`flex flex-col items-center text-center transition-all duration-700 ${showContent ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
        {/* Animated checkmark */}
        <div className="w-24 h-24 bg-white/20 rounded-full flex items-center justify-center mb-6 animate-pulse">
          <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center shadow-lg">
            <Shield className="w-8 h-8 text-[#1D9E75]" />
          </div>
        </div>

        <div className="flex items-center gap-2 mb-4">
          <PartyPopper className="w-6 h-6 text-yellow-300" />
          <h1 className="text-2xl font-extrabold text-white">Collection Holiday!</h1>
          <PartyPopper className="w-6 h-6 text-yellow-300" />
        </div>

        <p className="text-white/90 text-base leading-relaxed max-w-[280px] mb-3">
          Congratulations! Mayroon ka nang <strong>30 araw na pahinga</strong> mula sa mga collection calls.
        </p>

        <p className="text-white/70 text-sm max-w-[260px] mb-10">
          Mag-focus ka lang sa pagkumita. Walang mangungulit sa iyo habang aktibo ka.
        </p>

        {/* Badge */}
        <div className="bg-white/15 border border-white/30 rounded-2xl px-5 py-3 mb-10">
          <p className="text-white text-sm font-semibold">🛡️ 30 araw na natitira</p>
        </div>

        {/* CTA */}
        <button
          onClick={() => navigate('/dashboard')}
          className="w-full max-w-[280px] px-6 py-4 bg-white text-[#1D9E75] font-bold text-base rounded-2xl shadow-lg hover:bg-gray-50 active:scale-[0.98] transition-all min-h-[56px]"
        >
          Pumunta sa Dashboard
        </button>
      </div>
    </div>
  );
}
