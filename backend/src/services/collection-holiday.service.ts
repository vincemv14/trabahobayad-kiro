// =============================================================================
// TrabahoBayad Backend — Collection Holiday Service
// =============================================================================
// Manages the one-time 30-day collection pause that activates on a debtor's
// first task completion. While active, all agency collection actions are blocked.
//
// Key rules:
// - One-time activation per debtor lifetime (Requirement 7.9)
// - 30-day inactivity timer resets on each gig completion (Requirement 7.7)
// - Expires if no gig completed within 30 days (Requirement 7.6)
// =============================================================================

import { eq, and, lte } from 'drizzle-orm';
import { db, schema } from '../db/index.js';
import type { CollectionHoliday } from '../types/index.js';

const HOLIDAY_DURATION_DAYS = 30;

/**
 * Computes the expiry date: 30 days from the given reference date.
 */
function computeExpiryDate(from: Date): Date {
  const expiry = new Date(from);
  expiry.setDate(expiry.getDate() + HOLIDAY_DURATION_DAYS);
  return expiry;
}

/**
 * Activates a Collection Holiday for a debtor. This is a one-time activation
 * triggered on the debtor's first task completion.
 *
 * - If the debtor already has a record (activated and expired), returns null (rejected).
 * - If the debtor already has an active holiday, returns the existing record.
 * - Otherwise, creates a new holiday record.
 *
 * Validates: Requirements 7.1, 7.9
 *
 * @param debtorId - The debtor's unique identifier
 * @returns The CollectionHoliday record, or null if activation is rejected
 */
export async function activate(debtorId: string): Promise<CollectionHoliday | null> {
  // Check if debtor already has a collection holiday record
  const existing = await db
    .select()
    .from(schema.collectionHolidays)
    .where(eq(schema.collectionHolidays.debtorId, debtorId))
    .limit(1);

  if (existing.length > 0) {
    const record = existing[0];

    // If previously activated and now expired, reject second activation (Req 7.9)
    if (!record.isActive) {
      return null;
    }

    // If still active, return existing holiday
    return {
      debtorId: record.debtorId,
      activatedAt: record.activatedAt,
      lastActivityAt: record.lastActivityAt,
      expiresAt: record.expiresAt,
      isActive: record.isActive,
    };
  }

  // First-time activation
  const now = new Date();
  const expiresAt = computeExpiryDate(now);

  const [inserted] = await db
    .insert(schema.collectionHolidays)
    .values({
      debtorId,
      activatedAt: now,
      lastActivityAt: now,
      expiresAt,
      isActive: true,
      expiredByInactivity: false,
    })
    .returning();

  return {
    debtorId: inserted.debtorId,
    activatedAt: inserted.activatedAt,
    lastActivityAt: inserted.lastActivityAt,
    expiresAt: inserted.expiresAt,
    isActive: inserted.isActive,
  };
}

/**
 * Checks if a debtor has an active Collection Holiday.
 *
 * Validates: Requirement 7.2
 *
 * @param debtorId - The debtor's unique identifier
 * @returns true if the debtor has an active holiday, false otherwise
 */
export async function isActive(debtorId: string): Promise<boolean> {
  const result = await db
    .select({ isActive: schema.collectionHolidays.isActive })
    .from(schema.collectionHolidays)
    .where(
      and(
        eq(schema.collectionHolidays.debtorId, debtorId),
        eq(schema.collectionHolidays.isActive, true)
      )
    )
    .limit(1);

  return result.length > 0;
}

/**
 * Resets the 30-day inactivity timer when a debtor completes a gig.
 * Updates lastActivityAt to now and extends expiresAt by 30 days from now.
 *
 * Only updates if the debtor has an active holiday.
 *
 * Validates: Requirement 7.7
 *
 * @param debtorId - The debtor's unique identifier
 */
export async function resetTimer(debtorId: string): Promise<void> {
  const now = new Date();
  const newExpiresAt = computeExpiryDate(now);

  await db
    .update(schema.collectionHolidays)
    .set({
      lastActivityAt: now,
      expiresAt: newExpiresAt,
    })
    .where(
      and(
        eq(schema.collectionHolidays.debtorId, debtorId),
        eq(schema.collectionHolidays.isActive, true)
      )
    );
}

/**
 * Batch operation to expire stale Collection Holidays. Designed to be called
 * by a cron job. Expires all holidays where lastActivityAt + 30 days < now.
 *
 * Validates: Requirement 7.6
 *
 * @returns Array of debtor IDs whose holidays were expired
 */
export async function expireInactive(): Promise<string[]> {
  const now = new Date();

  // Find all active holidays that have expired (expiresAt has passed)
  const staleHolidays = await db
    .select({ debtorId: schema.collectionHolidays.debtorId })
    .from(schema.collectionHolidays)
    .where(
      and(
        eq(schema.collectionHolidays.isActive, true),
        lte(schema.collectionHolidays.expiresAt, now)
      )
    );

  if (staleHolidays.length === 0) {
    return [];
  }

  const expiredDebtorIds: string[] = [];

  // Expire each stale holiday
  for (const holiday of staleHolidays) {
    await db
      .update(schema.collectionHolidays)
      .set({
        isActive: false,
        expiredByInactivity: true,
      })
      .where(
        and(
          eq(schema.collectionHolidays.debtorId, holiday.debtorId),
          eq(schema.collectionHolidays.isActive, true)
        )
      );

    expiredDebtorIds.push(holiday.debtorId);
  }

  console.log(
    `[Collection Holiday] Expired ${expiredDebtorIds.length} stale holidays: ` +
      `[${expiredDebtorIds.join(', ')}]`
  );

  return expiredDebtorIds;
}

/**
 * Checks whether collection actions are allowed against a debtor.
 * Returns allowed=false with expiryDate if the debtor has an active holiday.
 *
 * Validates: Requirements 7.2, 7.5
 *
 * @param debtorId - The debtor's unique identifier
 * @returns Object with allowed status and optional expiry date
 */
export async function canCollect(
  debtorId: string
): Promise<{ allowed: boolean; expiryDate?: Date }> {
  const result = await db
    .select({ expiresAt: schema.collectionHolidays.expiresAt })
    .from(schema.collectionHolidays)
    .where(
      and(
        eq(schema.collectionHolidays.debtorId, debtorId),
        eq(schema.collectionHolidays.isActive, true)
      )
    )
    .limit(1);

  if (result.length > 0) {
    return {
      allowed: false,
      expiryDate: result[0].expiresAt,
    };
  }

  return { allowed: true };
}
