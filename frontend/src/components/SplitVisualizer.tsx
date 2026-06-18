import React from 'react';

interface SplitVisualizerProps {
  grossAmount: number;
  debtShare: number;
  debtorShare: number;
  splitRatio: number;
}

/**
 * SplitVisualizer — Visual breakdown of debt_share vs debtor_share per transaction.
 * Uses a horizontal stacked bar with color-coded portions.
 * - Brand Blue (#1B4F8A): debt portion ("Sa utang")
 * - Accent Amber (#E8A020): debtor portion ("Sa iyo")
 * Filipino labels for debtor-facing display.
 */
const SplitVisualizer: React.FC<SplitVisualizerProps> = ({
  grossAmount,
  debtShare,
  debtorShare,
  splitRatio,
}) => {
  const debtPercent = grossAmount > 0 ? (debtShare / grossAmount) * 100 : 0;
  const debtorPercent = grossAmount > 0 ? (debtorShare / grossAmount) * 100 : 0;

  const formatPeso = (amount: number): string => {
    return `₱${amount.toLocaleString('en-PH', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  return (
    <div className="w-full max-w-[375px]">
      {/* Amount labels above the bar */}
      <div className="flex justify-between items-center mb-1 text-xs font-inter">
        <span className="text-brand-blue font-semibold">
          {formatPeso(debtShare)}
        </span>
        <span className="text-brand-amber font-semibold">
          {formatPeso(debtorShare)}
        </span>
      </div>

      {/* Horizontal stacked bar */}
      <div className="flex w-full h-3 rounded-full overflow-hidden bg-gray-200">
        {debtPercent > 0 && (
          <div
            className="bg-brand-blue h-full transition-all duration-300"
            style={{ width: `${debtPercent}%` }}
            aria-label={`Bahagi sa utang: ${formatPeso(debtShare)}`}
          />
        )}
        {debtorPercent > 0 && (
          <div
            className="bg-brand-amber h-full transition-all duration-300"
            style={{ width: `${debtorPercent}%` }}
            aria-label={`Bahagi mo: ${formatPeso(debtorShare)}`}
          />
        )}
      </div>

      {/* Filipino labels below the bar */}
      <div className="flex justify-between items-center mt-1 text-[10px] font-inter text-gray-600">
        <span>Sa utang ({Math.round(splitRatio * 100)}%)</span>
        <span>Sa iyo ({Math.round((1 - splitRatio) * 100)}%)</span>
      </div>
    </div>
  );
};

export default SplitVisualizer;
