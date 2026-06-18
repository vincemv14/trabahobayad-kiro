import { Gift } from 'lucide-react';

/**
 * CollectionHolidayBadge — Reusable badge component for Collection Holiday status.
 *
 * - When active: green badge with Gift icon, "Collection Holiday" title, "{days} araw na natitira"
 * - When not yet activated: amber prompt to complete first gig
 * - Uses Brand Green (#1D9E75) and Lucide React Gift icon
 *
 * Validates: Requirements 7.3, 7.4, 7.8
 */

export interface CollectionHolidayBadgeProps {
  /** Whether the Collection Holiday is currently active */
  isActive: boolean;
  /** Number of remaining days (whole, rounded up) — shown when active */
  remainingDays?: number;
  /** Whether the holiday has ever been activated for this debtor */
  hasBeenActivated?: boolean;
}

export default function CollectionHolidayBadge({
  isActive,
  remainingDays,
  hasBeenActivated,
}: CollectionHolidayBadgeProps) {
  // Active holiday: green badge with remaining days in Filipino
  if (isActive && remainingDays != null) {
    return (
      <div className="flex items-center gap-2 bg-brand-green/10 border border-brand-green rounded-card px-4 py-3">
        <Gift size={20} className="text-brand-green flex-shrink-0" aria-hidden="true" />
        <div>
          <p className="text-sm font-semibold text-brand-green">Collection Holiday</p>
          <p className="text-xs text-brand-green/80">
            {remainingDays} araw na natitira
          </p>
        </div>
      </div>
    );
  }

  // Not yet activated: amber prompt to complete first gig
  if (!hasBeenActivated && !isActive) {
    return (
      <div className="flex items-center gap-2 bg-brand-amber/10 border border-brand-amber rounded-card px-4 py-3">
        <Gift size={20} className="text-brand-amber flex-shrink-0" aria-hidden="true" />
        <div>
          <p className="text-sm text-gray-700">
            Kumpletuhin ang unang gig para ma-activate!
          </p>
        </div>
      </div>
    );
  }

  // Holiday was already activated and expired, or other states — render nothing
  return null;
}
