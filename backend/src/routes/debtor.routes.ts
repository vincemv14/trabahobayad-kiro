// =============================================================================
// TrabahoBayad Backend — Debtor Dashboard & Gig API Routes
// =============================================================================
// GET /api/debtors/:id/dashboard — Returns debtor dashboard metrics
// GET /api/debtors/:id/gigs — Returns matched gigs from gig-matcher service
//
// Requirements: 8.1, 8.3, 8.4, 8.5, 3.3
// =============================================================================

import { Router, type Request, type Response } from 'express';
import { eq, and, gte } from 'drizzle-orm';
import { db, schema } from '../db/index.js';
import { getGigMatcherService, ProfileIncompleteError } from '../services/gig-matcher.service.js';
import * as collectionHolidayService from '../services/collection-holiday.service.js';

const router = Router();

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Calculates remaining days for an active collection holiday.
 */
function getRemainingDays(expiresAt: Date): number {
  const now = new Date();
  const diff = expiresAt.getTime() - now.getTime();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

// ─── GET /api/debtors/:id/dashboard ──────────────────────────────────────────

/**
 * Returns the debtor dashboard data including:
 * - Current balance & original debt
 * - Percentage paid
 * - Monthly metrics (earned, paid to debt, withdrawn)
 * - Payoff estimate based on 30-day average earning rate
 * - Collection holiday status
 *
 * Validates: Requirements 8.1, 8.3, 8.4, 8.5
 */
router.get('/:id/dashboard', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    // 1. Fetch debtor record
    const debtorResults = await db
      .select()
      .from(schema.debtors)
      .where(eq(schema.debtors.id, id))
      .limit(1);

    if (debtorResults.length === 0) {
      res.status(404).json({ error: 'Debtor not found' });
      return;
    }

    const debtor = debtorResults[0];
    const currentBalance = parseFloat(debtor.currentBalance);
    const originalDebt = parseFloat(debtor.debtAmount);
    const splitRatio = parseFloat(debtor.splitRatio);

    // 2. Calculate percentage paid (Requirement 8.1)
    const percentagePaid = originalDebt > 0
      ? Math.round(((originalDebt - currentBalance) / originalDebt) * 100 * 100) / 100
      : 0;

    // 3. Monthly metrics for current calendar month (Requirement 8.3)
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const monthlyWalletTxns = await db
      .select()
      .from(schema.walletTransactions)
      .where(
        and(
          eq(schema.walletTransactions.debtorId, id),
          gte(schema.walletTransactions.createdAt, monthStart.toISOString())
        )
      );

    let totalEarned = 0;
    let totalPaidToDebt = 0;
    let totalWithdrawn = 0;

    for (const txn of monthlyWalletTxns) {
      const amount = parseFloat(txn.amount);
      if (txn.type === 'earning') {
        totalEarned += amount;
      } else if (txn.type === 'split' && txn.debtPortion) {
        totalPaidToDebt += parseFloat(txn.debtPortion);
      } else if (txn.type === 'withdrawal') {
        totalWithdrawn += amount;
      }
    }

    // 4. Payoff estimate (Requirement 8.4, 8.5)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const recentSplitTxns = await db
      .select()
      .from(schema.splitTransactions)
      .where(
        and(
          eq(schema.splitTransactions.debtorId, id),
          gte(schema.splitTransactions.createdAt, thirtyDaysAgo.toISOString())
        )
      );

    let payoffEstimate: { months: number; days: number } | null = null;

    if (recentSplitTxns.length > 0) {
      // Sum gross earnings from last 30 days
      const totalGrossLast30Days = recentSplitTxns.reduce(
        (sum, txn) => sum + parseFloat(txn.grossAmount),
        0
      );

      // Average daily earning rate
      const avgDailyEarning = totalGrossLast30Days / 30;

      if (avgDailyEarning > 0 && currentBalance > 0) {
        // estimate = remaining_debt / (avg_daily_earning * split_ratio)
        const estimatedDays = Math.ceil(currentBalance / (avgDailyEarning * splitRatio));
        const months = Math.floor(estimatedDays / 30);
        const days = estimatedDays % 30;
        payoffEstimate = { months, days };
      }
    }

    // 5. Collection holiday status
    let collectionHoliday: { active: boolean; remainingDays?: number } | null = null;

    const holidayResults = await db
      .select()
      .from(schema.collectionHolidays)
      .where(eq(schema.collectionHolidays.debtorId, id))
      .limit(1);

    if (holidayResults.length > 0) {
      const holiday = holidayResults[0];
      if (holiday.isActive) {
        collectionHoliday = {
          active: true,
          remainingDays: getRemainingDays(holiday.expiresAt),
        };
      } else {
        collectionHoliday = { active: false };
      }
    }

    // 6. Build response
    res.status(200).json({
      debtorId: id,
      currentBalance,
      originalDebt,
      percentagePaid,
      monthlyMetrics: {
        totalEarned: Math.round(totalEarned * 100) / 100,
        totalPaidToDebt: Math.round(totalPaidToDebt * 100) / 100,
        totalWithdrawn: Math.round(totalWithdrawn * 100) / 100,
      },
      payoffEstimate,
      collectionHoliday,
    });
  } catch (error) {
    console.error('[Debtor Route] Dashboard error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── GET /api/debtors/:id/gigs ───────────────────────────────────────────────

/**
 * Returns matched gigs for the debtor from the gig-matcher service.
 * Top 10 gigs scored by Claude, sorted by relevance.
 *
 * Validates: Requirement 3.3
 */
router.get('/:id/gigs', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    // Verify debtor exists
    const debtorResults = await db
      .select({ id: schema.debtors.id })
      .from(schema.debtors)
      .where(eq(schema.debtors.id, id))
      .limit(1);

    if (debtorResults.length === 0) {
      res.status(404).json({ error: 'Debtor not found' });
      return;
    }

    // Get matched gigs from gig-matcher service
    const gigMatcher = getGigMatcherService();
    const matches = await gigMatcher.matchGigs(id);

    res.status(200).json({
      debtorId: id,
      gigs: matches,
      count: matches.length,
    });
  } catch (error) {
    if (error instanceof ProfileIncompleteError) {
      res.status(422).json({
        error: 'Profile incomplete',
        message: error.message,
        missingFields: error.missingFields,
      });
      return;
    }

    console.error('[Debtor Route] Gig feed error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
