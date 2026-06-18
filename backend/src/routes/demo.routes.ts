// =============================================================================
// TrabahoBayad Backend — Demo Simulation Routes
// =============================================================================
// Provides simulation endpoints for the hackathon demo panel.
// These routes allow presenters to trigger the full platform flow with
// pre-loaded demo data.
//
// Endpoints:
//   POST /api/demo/simulate-sms   — Run NLP classifier on a message
//   POST /api/demo/simulate-task  — Trigger split engine for a demo debtor
//   POST /api/demo/run-full       — Orchestrate full demo sequence
//
// Requirements: 11.2, 11.3, 11.5, 11.6, 11.7
// =============================================================================

import { Router, Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { debtors, walletTransactions } from '../db/schema.js';
import { getNlpService } from '../services/nlp.service.js';
import { processSplit } from '../services/split-engine.service.js';
import { getGigMatcherService } from '../services/gig-matcher.service.js';
import { activate as activateHoliday } from '../services/collection-holiday.service.js';
import { emitToDebtor, emitToAgency } from '../services/socket.service.js';

const router = Router();

// =============================================================================
// Helpers
// =============================================================================

/**
 * Pauses execution for a random duration between min and max milliseconds.
 * Used to simulate realistic delays between demo steps (2-4 seconds).
 */
function pause(minMs: number = 2000, maxMs: number = 4000): Promise<void> {
  const delay = Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
  return new Promise((resolve) => setTimeout(resolve, delay));
}

// =============================================================================
// POST /api/demo/simulate-sms — Simulate SMS trigger through NLP pipeline
// =============================================================================
// Sends a simulated message through the NLP classifier and returns the
// classification result. Must respond within 2 seconds (Requirement 11.2).
//
// Body: { message: string }
// Returns: { confidence, isHardship, detectedPhrases }

router.post('/simulate-sms', async (req: Request, res: Response) => {
  try {
    const { message } = req.body;

    if (!message || typeof message !== 'string') {
      return res.status(400).json({
        error: 'message is required and must be a string',
      });
    }

    const nlpService = getNlpService();
    const classification = await nlpService.classifyHardship(message);

    return res.json({
      confidence: classification.confidence,
      isHardship: classification.isHardship,
      detectedPhrases: classification.detectedPhrases,
    });
  } catch (error) {
    console.error('[DemoRoutes] simulate-sms error:', error);
    const message = error instanceof Error ? error.message : 'NLP classification failed';
    return res.status(500).json({ error: message });
  }
});

// =============================================================================
// POST /api/demo/simulate-task — Trigger split engine for a demo debtor
// =============================================================================
// Runs the full split engine flow for a selected demo debtor with a
// configurable earning amount between ₱100 and ₱10,000 (Requirement 11.3).
//
// Body: { debtorId: string, amount: number (100-10000) }
// Returns: SplitResult

router.post('/simulate-task', async (req: Request, res: Response) => {
  try {
    const { debtorId, amount } = req.body;

    // Validate debtorId
    if (!debtorId || typeof debtorId !== 'string') {
      return res.status(400).json({
        error: 'debtorId is required and must be a string',
      });
    }

    // Validate amount range (₱100 - ₱10,000)
    const numAmount = Number(amount);
    if (!amount || isNaN(numAmount) || numAmount < 100 || numAmount > 10000) {
      return res.status(400).json({
        error: 'amount is required and must be between 100 and 10000',
      });
    }

    // Verify debtor exists
    const [debtor] = await db
      .select()
      .from(debtors)
      .where(eq(debtors.id, debtorId))
      .limit(1);

    if (!debtor) {
      return res.status(404).json({ error: 'Debtor not found' });
    }

    // Run split engine
    const splitResult = await processSplit(debtorId, numAmount);

    return res.json({
      success: true,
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
    });
  } catch (error) {
    console.error('[DemoRoutes] simulate-task error:', error);
    const message = error instanceof Error ? error.message : 'Task simulation failed';
    return res.status(500).json({ error: message });
  }
});

// =============================================================================
// POST /api/demo/run-full — Orchestrate full demo sequence
// =============================================================================
// Runs the entire platform flow end-to-end with 2-4 second pauses between
// steps (Requirement 11.5). On completion returns a summary (Requirement 11.6).
// On failure includes step info and error reason (Requirement 11.7).
//
// Body: { debtorId: string }
// Steps:
//   1. Simulate SMS "walang trabaho"
//   2. Onboarding simulation
//   3. Gig matching
//   4. Task completion with split
//   5. Dashboard update via socket
//
// Returns: summary with balance before/after, split amounts, wallet entries,
//          status transitions

router.post('/run-full', async (req: Request, res: Response) => {
  try {
    const { debtorId } = req.body;

    if (!debtorId || typeof debtorId !== 'string') {
      return res.status(400).json({
        error: 'debtorId is required and must be a string',
      });
    }

    // Fetch debtor for initial state
    const [debtor] = await db
      .select()
      .from(debtors)
      .where(eq(debtors.id, debtorId))
      .limit(1);

    if (!debtor) {
      return res.status(404).json({ error: 'Debtor not found' });
    }

    const balanceBefore = parseFloat(debtor.currentBalance);
    const withdrawableBefore = parseFloat(debtor.withdrawableBalance);
    const statusBefore = debtor.status;

    const steps: Array<{ step: number; name: string; status: string; result?: unknown }> = [];
    let currentStep = 0;

    // ─── Step 1: Simulate SMS "walang trabaho" ─────────────────────────────
    currentStep = 1;
    try {
      const nlpService = getNlpService();
      const classification = await nlpService.classifyHardship('walang trabaho');

      steps.push({
        step: 1,
        name: 'SMS Trigger — NLP Classification',
        status: 'completed',
        result: {
          message: 'walang trabaho',
          confidence: classification.confidence,
          isHardship: classification.isHardship,
          detectedPhrases: classification.detectedPhrases,
        },
      });
    } catch (error) {
      return res.status(500).json({
        error: 'Demo sequence failed',
        failedStep: currentStep,
        stepName: 'SMS Trigger — NLP Classification',
        reason: error instanceof Error ? error.message : 'Unknown error',
        completedSteps: steps,
      });
    }

    await pause();

    // ─── Step 2: Onboarding simulation ─────────────────────────────────────
    currentStep = 2;
    try {
      // Simulate onboarding: ensure debtor status transitions
      const onboardingData = {
        skills: debtor.skills,
        hoursPerDay: debtor.hoursPerDay,
        deviceType: debtor.deviceType,
        province: debtor.province,
        debtAmount: debtor.debtAmount,
        splitRatio: debtor.splitRatio,
      };

      // Update status to active if onboarding
      if (debtor.status === 'onboarding') {
        await db
          .update(debtors)
          .set({ status: 'active', updatedAt: new Date() })
          .where(eq(debtors.id, debtorId));
      }

      steps.push({
        step: 2,
        name: 'Onboarding Simulation',
        status: 'completed',
        result: {
          profile: onboardingData,
          statusTransition: debtor.status === 'onboarding' ? 'onboarding → active' : 'already active',
        },
      });
    } catch (error) {
      return res.status(500).json({
        error: 'Demo sequence failed',
        failedStep: currentStep,
        stepName: 'Onboarding Simulation',
        reason: error instanceof Error ? error.message : 'Unknown error',
        completedSteps: steps,
      });
    }

    await pause();

    // ─── Step 3: Gig matching ──────────────────────────────────────────────
    currentStep = 3;
    let matchedGigs: unknown[] = [];
    try {
      const gigMatcher = getGigMatcherService();
      matchedGigs = await gigMatcher.matchGigs(debtorId);

      steps.push({
        step: 3,
        name: 'Gig Matching',
        status: 'completed',
        result: {
          matchedGigsCount: matchedGigs.length,
          topGigs: matchedGigs.slice(0, 3),
        },
      });
    } catch (error) {
      return res.status(500).json({
        error: 'Demo sequence failed',
        failedStep: currentStep,
        stepName: 'Gig Matching',
        reason: error instanceof Error ? error.message : 'Unknown error',
        completedSteps: steps,
      });
    }

    await pause();

    // ─── Step 4: Task completion with split ────────────────────────────────
    currentStep = 4;
    let splitResult;
    try {
      // Use ₱500 as the demo task earning amount
      const demoEarning = 500;
      splitResult = await processSplit(debtorId, demoEarning);

      // Activate collection holiday (first task completion triggers it)
      const holidayResult = await activateHoliday(debtorId);

      steps.push({
        step: 4,
        name: 'Task Completion & Split',
        status: 'completed',
        result: {
          grossAmount: splitResult.grossAmount,
          debtShare: splitResult.debtShare,
          debtorShare: splitResult.debtorShare,
          splitRatio: splitResult.splitRatio,
          newDebtBalance: splitResult.newDebtBalance,
          newWithdrawableBalance: splitResult.newWithdrawableBalance,
          debtFullyPaid: splitResult.debtFullyPaid,
          disbursementStatus: splitResult.disbursementStatus,
          holidayActivated: holidayResult !== null,
        },
      });
    } catch (error) {
      return res.status(500).json({
        error: 'Demo sequence failed',
        failedStep: currentStep,
        stepName: 'Task Completion & Split',
        reason: error instanceof Error ? error.message : 'Unknown error',
        completedSteps: steps,
      });
    }

    await pause();

    // ─── Step 5: Dashboard update via socket ───────────────────────────────
    currentStep = 5;
    try {
      // Emit real-time dashboard update events
      await emitToDebtor(debtorId, 'balance_update', {
        previousBalance: balanceBefore,
        newBalance: splitResult.newDebtBalance,
        paymentAmount: splitResult.debtShare,
        timestamp: new Date().toISOString(),
      });

      await emitToAgency('demo_update', {
        debtorId,
        event: 'full_demo_completed',
        paymentAmount: splitResult.debtShare,
        newDebtBalance: splitResult.newDebtBalance,
        timestamp: new Date().toISOString(),
      });

      steps.push({
        step: 5,
        name: 'Dashboard Update (Socket.io)',
        status: 'completed',
        result: {
          emittedEvents: ['balance_update', 'demo_update'],
        },
      });
    } catch (error) {
      // Socket failure shouldn't break the demo — log and continue
      steps.push({
        step: 5,
        name: 'Dashboard Update (Socket.io)',
        status: 'completed_with_warning',
        result: {
          warning: 'Socket emission failed but demo data was persisted',
        },
      });
    }

    // ─── Fetch final state ─────────────────────────────────────────────────
    const [finalDebtor] = await db
      .select()
      .from(debtors)
      .where(eq(debtors.id, debtorId))
      .limit(1);

    // Fetch wallet entries created during this demo
    const recentWalletEntries = await db
      .select()
      .from(walletTransactions)
      .where(eq(walletTransactions.debtorId, debtorId))
      .limit(5);

    // ─── Build summary (Requirement 11.6) ──────────────────────────────────
    const balanceAfter = finalDebtor ? parseFloat(finalDebtor.currentBalance) : splitResult.newDebtBalance;
    const statusAfter = finalDebtor ? finalDebtor.status : statusBefore;

    return res.json({
      success: true,
      summary: {
        balanceBefore,
        balanceAfter,
        totalPaidToDept: balanceBefore - balanceAfter,
        splitAmounts: {
          grossAmount: splitResult.grossAmount,
          debtShare: splitResult.debtShare,
          debtorShare: splitResult.debtorShare,
        },
        withdrawableBefore,
        withdrawableAfter: splitResult.newWithdrawableBalance,
        walletEntries: recentWalletEntries.map((entry) => ({
          id: entry.id,
          type: entry.type,
          amount: entry.amount,
          debtPortion: entry.debtPortion,
          debtorPortion: entry.debtorPortion,
          status: entry.status,
          createdAt: entry.createdAt,
        })),
        statusTransitions: {
          before: statusBefore,
          after: statusAfter,
        },
      },
      steps,
    });
  } catch (error) {
    console.error('[DemoRoutes] run-full error:', error);
    const message = error instanceof Error ? error.message : 'Full demo simulation failed';
    return res.status(500).json({ error: message });
  }
});

export default router;
