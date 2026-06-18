// =============================================================================
// TrabahoBayad Backend — Task Routes
// =============================================================================
// Handles task completion which triggers the split engine pipeline.
//
// Endpoints:
//   POST /api/tasks/:id/complete — Mark task as complete, trigger split + holiday + socket
//
// Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 9.8
// =============================================================================

import { Router, Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { debtors, gigs } from '../db/schema.js';
import { processSplit } from '../services/split-engine.service.js';
import { activate, resetTimer } from '../services/collection-holiday.service.js';
import { emitToDebtor, emitToAgency } from '../services/socket.service.js';

const router = Router();

// =============================================================================
// POST /api/tasks/:id/complete — Complete a task and trigger split pipeline
// =============================================================================
// Flow: 1) Split Engine → 2) Collection Holiday activation/reset → 3) Socket events
//
// The task completion triggers the entire earnings pipeline:
// - Split engine divides earnings between debt and debtor
// - Collection holiday activates (first time) or resets timer
// - Real-time socket events notify debtor and agency dashboards

router.post('/:id/complete', async (req: Request, res: Response) => {
  try {
    const { id: taskId } = req.params;
    const { debtorId, amount } = req.body;

    // Validate required fields
    if (!debtorId) {
      return res.status(400).json({ error: 'debtorId is required' });
    }

    if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) {
      return res.status(400).json({ error: 'amount is required and must be a positive number' });
    }

    const grossAmount = Number(amount);

    // Verify debtor exists
    const [debtor] = await db
      .select()
      .from(debtors)
      .where(eq(debtors.id, debtorId))
      .limit(1);

    if (!debtor) {
      return res.status(404).json({ error: 'Debtor not found' });
    }

    // Verify task/gig exists (optional — MVP may not always have gig record)
    const [gig] = await db
      .select()
      .from(gigs)
      .where(eq(gigs.id, taskId))
      .limit(1);

    // --- Step 1: Trigger Split Engine ---
    // processSplit handles: calculate split, hold in escrow, disburse to agency,
    // release debtor share, emit socket events internally
    const splitResult = await processSplit(debtorId, grossAmount);

    // --- Step 2: Collection Holiday activation/reset ---
    // First task completion activates the 30-day holiday
    // Subsequent completions reset the inactivity timer
    let holidayStatus: 'activated' | 'reset' | 'already_expired' = 'reset';

    const holidayResult = await activate(debtorId);
    if (holidayResult) {
      // Holiday is active (either newly activated or already existed)
      // Reset the inactivity timer for subsequent completions
      await resetTimer(debtorId);
      holidayStatus = 'activated';
    } else {
      // Holiday was previously used and expired — just reset if still active
      await resetTimer(debtorId);
      holidayStatus = 'already_expired';
    }

    // --- Step 3: Emit Socket events ---
    // Additional task-completion-specific events beyond what split engine emits
    try {
      await emitToDebtor(debtorId, 'task_completed', {
        taskId,
        grossAmount,
        debtorShare: splitResult.debtorShare,
        debtShare: splitResult.debtShare,
        newWithdrawableBalance: splitResult.newWithdrawableBalance,
        newDebtBalance: splitResult.newDebtBalance,
        debtFullyPaid: splitResult.debtFullyPaid,
        holidayStatus,
        timestamp: new Date().toISOString(),
      });

      await emitToAgency('task_completed', {
        debtorId,
        taskId,
        grossAmount,
        debtShare: splitResult.debtShare,
        newDebtBalance: splitResult.newDebtBalance,
        timestamp: new Date().toISOString(),
      });
    } catch {
      // Socket emission failure should not break the task completion
      console.warn(`[TaskRoutes] Socket event emission failed for task ${taskId}`);
    }

    return res.json({
      success: true,
      taskId,
      split: {
        transactionId: splitResult.transactionId,
        grossAmount: splitResult.grossAmount,
        debtShare: splitResult.debtShare,
        debtorShare: splitResult.debtorShare,
        splitRatio: splitResult.splitRatio,
        newDebtBalance: splitResult.newDebtBalance,
        newWithdrawableBalance: splitResult.newWithdrawableBalance,
        debtFullyPaid: splitResult.debtFullyPaid,
        disbursementStatus: splitResult.disbursementStatus,
      },
      holiday: {
        status: holidayStatus,
      },
    });
  } catch (error) {
    console.error('[TaskRoutes] Task completion error:', error);
    const message = error instanceof Error ? error.message : 'Failed to complete task';
    return res.status(500).json({ error: message });
  }
});

export default router;
