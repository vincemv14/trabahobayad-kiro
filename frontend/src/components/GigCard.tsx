import { CheckCircle } from 'lucide-react';

export interface GigCardProps {
  gigId: string;
  title: string;
  payAmount: number;
  score: number; // 0-100
  reasoning: string; // Filipino, max 150 chars
  onAccept?: (gigId: string) => void;
}

/**
 * GigCard displays a matched gig opportunity for a debtor.
 * Shows title, pay amount (₱), match score indicator, Filipino reasoning,
 * and an accept action button.
 *
 * Validates: Requirements 3.3, 3.4
 */
export function GigCard({
  gigId,
  title,
  payAmount,
  score,
  reasoning,
  onAccept,
}: GigCardProps) {
  const formattedPay = `₱${payAmount.toLocaleString('en-PH')}`;
  const clampedScore = Math.max(0, Math.min(100, score));
  const truncatedReasoning =
    reasoning.length > 150 ? reasoning.slice(0, 150) : reasoning;

  return (
    <article
      className="rounded-card bg-white shadow-sm border border-gray-100 p-4 flex flex-col gap-3"
      aria-label={`Gig: ${title}`}
    >
      {/* Top: Title + Pay */}
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-base font-bold text-gray-900 leading-tight">
          {title}
        </h3>
        <span className="shrink-0 text-sm font-semibold bg-brand-amber/15 text-brand-amber px-2 py-0.5 rounded-input">
          {formattedPay}
        </span>
      </div>

      {/* Middle: Match Score Indicator */}
      <div className="flex items-center gap-2">
        <div
          className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden"
          role="progressbar"
          aria-valuenow={clampedScore}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Match score: ${clampedScore}%`}
        >
          <div
            className="h-full bg-brand-blue rounded-full transition-all duration-300"
            style={{ width: `${clampedScore}%` }}
          />
        </div>
        <span className="text-xs font-medium text-brand-blue min-w-[2.5rem] text-right">
          {clampedScore}%
        </span>
      </div>

      {/* Bottom: Filipino Reasoning */}
      <p className="text-sm text-gray-500 leading-snug">{truncatedReasoning}</p>

      {/* Action Button */}
      {onAccept && (
        <button
          type="button"
          onClick={() => onAccept(gigId)}
          className="mt-1 self-end inline-flex items-center justify-center gap-1.5 min-w-[44px] min-h-[44px] px-4 py-2 bg-brand-blue text-white text-sm font-medium rounded-input hover:bg-brand-blue/90 active:bg-brand-blue/80 transition-colors focus:outline-none focus:ring-2 focus:ring-brand-blue/50 focus:ring-offset-2"
          aria-label={`Tanggapin ang gig: ${title}`}
        >
          <CheckCircle size={18} aria-hidden="true" />
          Tanggapin
        </button>
      )}
    </article>
  );
}
