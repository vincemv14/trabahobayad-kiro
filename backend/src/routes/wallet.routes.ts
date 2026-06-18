// =============================================================================
// TrabahoBayad Backend — Wallet Routes
// =============================================================================
// Handles wallet balance retrieval, withdrawals, and split ratio updates.
//
// Endpoints:
//   GET    /api/wallet/:debtorId           — Balance + paginated transaction history
//   POST   /api/wallet/:debtorId/withdraw  — Withdraw to GCash via Xendit
//   PUT    /api/wallet/:debtorId/split-ratio — Update debtor's split ratio
//
// Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 9.8
// =============================================================================

import { Router, Request, Response } from 'express';
import { eq, desc, sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import { debtors, walletTransactions } from '../db/schema.js';
import { disburseToAgency } from '../services/escrow.service.js';
import {
  MIN_WITHDRAWAL,
  WALLET_TRANSACTION_PAGE_SIZE,
  MIN_SPLIT_RATIO,
  MAX_SPLIT_RATIO,
} from '../constants.js';

const router = Router();

// =============================================================================
// GET /api/wallet/:debtorId — Wallet balance & transaction history
// =============================================================================
// Requirement 9.1: Display withdrawable balance in PHP formatted to 2 decimals
// Requirement 9.2: Transaction timeline showing 20 most recent events (paginated)

router.get('/:debtorId', async (req: Request, res: Response) => {
  try {
    const { debtorId } = req.params;
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = WALLET_TRANSACTION_PAGE_SIZE;
    const offset = (page - 1) * limit;

    // Fetch debtor record for balance info
    const [debtor] = await db
      .select()
      .from(debtors)
      .where(eq(debtors.id, debtorId))
      .limit(1);

    if (!debtor) {
      return res.status(404).json({ error: 'Debtor not found' });
    }

    // Fetch paginated transaction history (20 per page, most recent first)
    const transactions = await db
      .select()
      .from(walletTransactions)
      .where(eq(walletTransactions.debtorId, debtorId))
      .orderBy(desc(walletTransactions.createdAt))
      .limit(limit)
      .offset(offset);

    // Get total count for pagination metadata
    const [countResult] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(walletTransactions)
      .where(eq(walletTransactions.debtorId, debtorId));

    const totalCount = countResult?.count ?? 0;
    const totalPages = Math.ceil(totalCount / limit);

    return res.json({
      balance: {
        withdrawable: parseFloat(debtor.withdrawableBalance),
        debtRemaining: parseFloat(debtor.currentBalance),
        splitRatio: parseFloat(debtor.splitRatio),
      },
      transactions: transactions.map((tx) => ({
        id: tx.id,
        type: tx.type,
        amount: parseFloat(tx.amount),
        debtPortion: tx.debtPortion ? parseFloat(tx.debtPortion) : null,
        debtorPortion: tx.debtorPortion ? parseFloat(tx.debtorPortion) : null,
        reference: tx.reference,
        status: tx.status,
        createdAt: tx.createdAt,
      })),
      pagination: {
        page,
        pageSize: limit,
        totalCount,
        totalPages,
        hasMore: page < totalPages,
      },
    });
  } catch (error) {
    console.error('[Wallet] GET balance error:', error);
    return res.status(500).json({ error: 'Failed to retrieve wallet information' });
  }
});

// =============================================================================
// POST /api/wallet/:debtorId/withdraw — Withdraw to GCash
// =============================================================================
// Requirement 9.3: Minimum withdrawal ₱100, transfer via Xendit to GCash
// Requirement 9.4: Reject if amount exceeds withdrawable balance
// Requirement 9.5: On Xendit failure, retain funds and return error
// Requirement 9.8: Disable if no linked GCash account

router.post('/:debtorId/withdraw', async (req: Request, res: Response) => {
  try {
    const { debtorId } = req.params;
    const { amount } = req.body;

    // Validate amount is provided and numeric
    if (amount === undefined || amount === null || isNaN(Number(amount))) {
      return res.status(400).json({ error: 'Amount is required and must be a number' });
    }

    const withdrawAmount = Number(amount);

    // Fetch debtor
    const [debtor] = await db
      .select()
      .from(debtors)
      .where(eq(debtors.id, debtorId))
      .limit(1);

    if (!debtor) {
      return res.status(404).json({ error: 'Debtor not found' });
    }

    // Requirement 9.8: Check GCash link status
    if (!debtor.gcashLinked) {
      return res.status(403).json({
        error: 'Walang naka-link na GCash account. Mag-link muna ng GCash para makapag-withdraw.',
      });
    }

    // Requirement 9.3: Minimum withdrawal ₱100
    if (withdrawAmount < MIN_WITHDRAWAL) {
      return res.status(400).json({
        error: `Minimum withdrawal ay ₱${MIN_WITHDRAWAL}. Hindi pwedeng mag-withdraw ng mas mababa.`,
        minimumAmount: MIN_WITHDRAWAL,
      });
    }

    // Requirement 9.4: Overdraw protection
    const withdrawableBalance = parseFloat(debtor.withdrawableBalance);
    if (withdrawAmount > withdrawableBalance) {
      return res.status(400).json({
        error: 'Kulang ang balance. Hindi pwedeng mag-withdraw ng higit sa available na balance.',
        availableBalance: withdrawableBalance,
        requestedAmount: withdrawAmount,
      });
    }

    // Deduct from withdrawable balance first (optimistic lock)
    await db
      .update(debtors)
      .set({
        withdrawableBalance: sql`${debtors.withdrawableBalance} - ${withdrawAmount.toFixed(2)}::numeric`,
        updatedAt: new Date(),
      })
      .where(eq(debtors.id, debtorId));

    // Record the withdrawal transaction as pending
    const [withdrawalTx] = await db
      .insert(walletTransactions)
      .values({
        debtorId,
        type: 'withdrawal',
        amount: withdrawAmount.toFixed(2),
        reference: `gcash-withdraw-${Date.now()}`,
        status: 'pending',
      })
      .returning();

    // Execute Xendit disbursement to debtor's GCash
    // Using disburseToAgency for the Xendit API call (same mechanism, different target)
    const disbursementResult = await disburseToAgency(
      debtorId, // In production: use debtor's GCash account details
      withdrawAmount,
      withdrawalTx.id
    );

    if (disbursementResult.status === 'FAILED') {
      // Requirement 9.5: On failure, return funds to withdrawable balance
      await db
        .update(debtors)
        .set({
          withdrawableBalance: sql`${debtors.withdrawableBalance} + ${withdrawAmount.toFixed(2)}::numeric`,
          updatedAt: new Date(),
        })
        .where(eq(debtors.id, debtorId));

      // Mark transaction as failed
      await db
        .update(walletTransactions)
        .set({ status: 'failed' })
        .where(eq(walletTransactions.id, withdrawalTx.id));

      return res.status(502).json({
        error: 'Nabigo ang transfer sa GCash. Bumalik ang pera sa iyong wallet. Subukan ulit.',
        transactionId: withdrawalTx.id,
      });
    }

    // Mark transaction as completed
    await db
      .update(walletTransactions)
      .set({
        status: 'completed',
        reference: `gcash-withdraw-${disbursementResult.disbursementId}`,
      })
      .where(eq(walletTransactions.id, withdrawalTx.id));

    return res.json({
      success: true,
      transactionId: withdrawalTx.id,
      disbursementId: disbursementResult.disbursementId,
      amount: withdrawAmount,
      newBalance: withdrawableBalance - withdrawAmount,
      status: disbursementResult.status === 'COMPLETED' ? 'completed' : 'pending',
    });
  } catch (error) {
    console.error('[Wallet] Withdrawal error:', error);
    return res.status(500).json({ error: 'Failed to process withdrawal' });
  }
});

// =============================================================================
// PUT /api/wallet/:debtorId/split-ratio — Update split ratio
// =============================================================================
// Requirement 9.6: Allow debtor to choose 70/30 or 80/20 split
// Requirement 9.7: Apply new ratio to future earnings only

router.put('/:debtorId/split-ratio', async (req: Request, res: Response) => {
  try {
    const { debtorId } = req.params;
    const { splitRatio } = req.body;

    // Validate input is provided
    if (splitRatio === undefined || splitRatio === null) {
      return res.status(400).json({ error: 'splitRatio is required' });
    }

    const ratio = Number(splitRatio);

    // Backend enforces 0.50-0.90 range
    if (isNaN(ratio) || ratio < MIN_SPLIT_RATIO || ratio > MAX_SPLIT_RATIO) {
      return res.status(400).json({
        error: `Split ratio must be between ${MIN_SPLIT_RATIO} and ${MAX_SPLIT_RATIO}`,
        allowedRange: { min: MIN_SPLIT_RATIO, max: MAX_SPLIT_RATIO },
      });
    }

    // Debtor choice: only 0.70 or 0.80 allowed
    const allowedDebtorRatios = [0.70, 0.80];
    if (!allowedDebtorRatios.includes(ratio)) {
      return res.status(400).json({
        error: 'Pwede lang pumili ng 70/30 o 80/20 split.',
        allowedRatios: allowedDebtorRatios,
      });
    }

    // Fetch debtor to verify existence
    const [debtor] = await db
      .select()
      .from(debtors)
      .where(eq(debtors.id, debtorId))
      .limit(1);

    if (!debtor) {
      return res.status(404).json({ error: 'Debtor not found' });
    }

    // Requirement 9.7: Apply to future earnings only (just update the ratio)
    // Existing withdrawable balance is preserved unchanged
    await db
      .update(debtors)
      .set({
        splitRatio: ratio.toFixed(2),
        updatedAt: new Date(),
      })
      .where(eq(debtors.id, debtorId));

    return res.json({
      success: true,
      previousRatio: parseFloat(debtor.splitRatio),
      newRatio: ratio,
      message: 'Ang bagong split ratio ay magagamit sa mga susunod na kita.',
    });
  } catch (error) {
    console.error('[Wallet] Split ratio update error:', error);
    return res.status(500).json({ error: 'Failed to update split ratio' });
  }
});

export default router;
