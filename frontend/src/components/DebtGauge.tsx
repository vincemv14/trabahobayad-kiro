import { useEffect, useRef, useState } from 'react';

interface DebtGaugeProps {
  currentBalance: number;
  originalDebt: number;
  previousBalance?: number;
}

/**
 * DebtGauge — Circular animated progress showing debt paid off percentage.
 * Animates from previous to new balance on Socket.io "balance_update" event (800ms transition).
 * Displays current balance in ₱ format with Filipino labels.
 *
 * Validates: Requirements 8.1, 8.2, 6.2
 */
export default function DebtGauge({
  currentBalance,
  originalDebt,
  previousBalance,
}: DebtGaugeProps) {
  const [displayBalance, setDisplayBalance] = useState(currentBalance);
  const animationRef = useRef<number | null>(null);
  const startTimeRef = useRef<number | null>(null);

  const ANIMATION_DURATION = 800; // ms

  // Animate balance transition when currentBalance changes
  useEffect(() => {
    const from = previousBalance ?? displayBalance;
    const to = currentBalance;

    // No animation needed if values are the same
    if (from === to) {
      setDisplayBalance(to);
      return;
    }

    // Cancel any in-progress animation
    if (animationRef.current !== null) {
      cancelAnimationFrame(animationRef.current);
    }

    startTimeRef.current = null;

    const animate = (timestamp: number) => {
      if (startTimeRef.current === null) {
        startTimeRef.current = timestamp;
      }

      const elapsed = timestamp - startTimeRef.current;
      const progress = Math.min(elapsed / ANIMATION_DURATION, 1);

      // Ease-out cubic for smooth deceleration
      const eased = 1 - Math.pow(1 - progress, 3);
      const interpolated = from + (to - from) * eased;

      setDisplayBalance(interpolated);

      if (progress < 1) {
        animationRef.current = requestAnimationFrame(animate);
      } else {
        setDisplayBalance(to);
        animationRef.current = null;
      }
    };

    animationRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationRef.current !== null) {
        cancelAnimationFrame(animationRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentBalance, previousBalance]);

  // Calculate percentage paid off
  const paidOff = originalDebt > 0
    ? Math.max(0, Math.min(100, ((originalDebt - displayBalance) / originalDebt) * 100))
    : 0;

  // SVG circular gauge parameters
  const size = 200;
  const strokeWidth = 16;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const filledLength = (paidOff / 100) * circumference;
  const remainingLength = circumference - filledLength;

  // Format currency in Philippine Peso
  const formatPeso = (amount: number): string => {
    return `₱${amount.toLocaleString('en-PH', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  return (
    <div className="flex flex-col items-center gap-3">
      {/* Circular SVG Gauge */}
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="transform -rotate-90"
          aria-label={`Debt gauge: ${paidOff.toFixed(0)}% nababayaran na`}
          role="progressbar"
          aria-valuenow={Math.round(paidOff)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          {/* Background track (remaining) */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#E5E7EB"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />
          {/* Filled portion (paid off) — Brand Blue */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#1B4F8A"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={`${filledLength} ${remainingLength}`}
            className="transition-[stroke-dasharray] duration-[800ms] ease-out"
          />
        </svg>

        {/* Center text — current balance */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xs text-gray-500 font-inter">Balanse</span>
          <span className="text-lg font-bold text-brand-blue font-inter leading-tight">
            {formatPeso(displayBalance)}
          </span>
        </div>
      </div>

      {/* Label below gauge */}
      <div className="text-center">
        <p className="text-sm text-gray-600 font-inter">Nababayaran na</p>
        <p className="text-xl font-bold font-inter" style={{ color: '#E8A020' }}>
          {paidOff.toFixed(1)}%
        </p>
      </div>
    </div>
  );
}
