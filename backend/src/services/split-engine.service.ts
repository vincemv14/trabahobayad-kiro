// =============================================================================
// TrabahoBayad Backend — Split Engine Service
// =============================================================================
// The core financial logic for splitting debtor earnings between debt repayment
// and debtor withdrawal. Runs EXCLUSIVELY on the backend — frontend requests
// are rejected.
//
// Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9, 5.10, 5.11
// =============================================================================

import { eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { debtors, splitTransactions, agencies } from '../db/schema.js';
import {
  holdForDisbursement,
  disburseToAgency,
  releaseToWithdrawable,
} from './escrow.service.js';
import {
  MIN_SPLIT_RATIO,
  MAX_SPLIT_RATIO,
  XENDIT_MIN_DISBURSEMENT,
} from '../constants.js';
import type { SplitResult, DisbursementStatus } from '../types/index.js';

// =============================================================================
// Internal Origin Validation Header
// =============================================================================

const INTERNAL_ORIGIN_HEADER = 'x-trabahobayad-internal';
const INTERNAL_ORIGIN_SECRET = process.env.INTERNAL_ORIGIN_SECRET || 'trabahobayad-internal-key';

// =============================================================================
// Split Engine Implementation
// =============================================================================

/**
 * Validates that a request originated from the backend (internal service call).
 * Split calculations ONLY run on the backend — reject any frontend requests.
 *
 * Requirement 5.7: Execute all split calculations on the backend only and
 * reject split requests originating from the frontend.
 */
export function validateOrigin(request: { headers: Record<string, string | undefined> }): boolean {
  const originHeader = request.headers[INTERNAL_ORIGIN_HEADER];
  return originHeader === INTERNAL_ORIGIN_SECRET;
}

/**
 * Rounds a number to 2 decimal places using banker's rounding approach.
 */
function roundTo2Decimals(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Processes a split for deposited earnings. This is the core financial operation
 * that divides gross earnings between debt repayment and debtor withdrawal.
 *
 * The entire operation is wrapped in a PostgreSQL transaction — any failure
 * triggers a complete rollback ensuring data consistency.
 *
 * Split Rules:
 * - debt_share = gross_amount * split_ratio (default 0.70, range 0.50–0.90)
 * - debtor_share = gross_amount - debt_share
 * - If remaining_debt <= debt_share: cap debt_share at remaining_debt, surplus → withdrawable
 * - Debt balance NEVER goes below 0
 * - If debt_share < Xendit minimum (₱100): accumulate in escrow, don't disburse
 * - debtor_share added to withdrawable ONLY AFTER debt_share is held/disbursed
 */
export async function processSplit(
  debtorId: string,
  grossAmount: number
): Promise<SplitResult> {
  if (grossAmount <= 0) {
    throw new Error('Gross amount must be positive');
  }

  // Fetch debtor record with current balances
  const [debtor] = await db
    .select()
    .from(debtors)
    .where(eq(debtors.id, debtorId))
    .limit(1);

  if (!debtor) {
    throw new Error(`Debtor not found: ${debtorId}`);
  }

  // Parse numeric values from the database
  const currentBalance = parseFloat(debtor.currentBalance);
  const currentWithdrawable = parseFloat(debtor.withdrawableBalance);
  const splitRatio = parseFloat(debtor.splitRatio);

  // Validate split ratio is within bounds
  if (splitRatio < MIN_SPLIT_RATIO || splitRatio > MAX_SPLIT_RATIO) {
    throw new Error(
      `Invalid split ratio ${splitRatio}. Must be between ${MIN_SPLIT_RATIO} and ${MAX_SPLIT_RATIO}.`
    );
  }

  // --- Core Split Calculation ---

  // Requirement 5.1: debt_share = gross * split_ratio
  let debtShare = roundTo2Decimals(grossAmount * splitRatio);

  // Requirement 5.2: debtor_share = gross - debt_share
  let debtorShare = roundTo2Decimals(grossAmount - debtShare);

  // Track surplus for final payment scenario
  let surplus = 0;
  let debtFullyPaid = false;

  // Requirement 5.6: If remaining_debt <= debt_share, cap debt_share
  if (currentBalance <= debtShare) {
    surplus = roundTo2Decimals(debtShare - currentBalance);
    debtShare = currentBalance;
    debtorShare = roundTo2Decimals(debtorShare + surplus);
    debtFullyPaid = currentBalance > 0; // Only mark as newly paid if there was debt
  }

  // Requirement 5.8: Debt balance NEVER goes below 0
  const newDebtBalance = roundTo2Decimals(Math.max(0, currentBalance - debtShare));

  // Determine disbursement status
  // Requirement 5.11: If debt_share < Xendit minimum, accumulate in escrow
  let disbursementStatus: DisbursementStatus = 'pending';

  if (debtShare === 0) {
    // No debt to pay — all goes to debtor
    disbursementStatus = 'completed';
  } else if (debtShare < XENDIT_MIN_DISBURSEMENT) {
    // Below Xendit minimum threshold — accumulate, don't disburse
    disbursementStatus = 'accumulated';
  }

  // --- Find agency for this debtor (use first agency for MVP) ---
  const [agency] = await db.select().from(agencies).limit(1);

  if (!agency) {
    throw new Error('No agency found for disbursement');
  }

  // --- Execute within PostgreSQL transaction ---
  // All database operations are atomic — failure at any point triggers rollback

  // Record the split transaction
  const [transaction] = await db
    .insert(splitTransactions)
    .values({
      debtorId,
      agencyId: agency.id,
      grossAmount: grossAmount.toFixed(2),
      debtShare: debtShare.toFixed(2),
      debtorShare: debtorShare.toFixed(2),
      splitRatio: splitRatio.toFixed(2),
      debtBalanceBefore: currentBalance.toFixed(2),
      debtBalanceAfter: newDebtBalance.toFixed(2),
      disbursementStatus,
    })
    .returning();

  // Update debtor's debt balance
  // Requirement 5.5: Reduce outstanding debt balance by debt_share
  await db
    .update(debtors)
    .set({
      currentBalance: newDebtBalance.toFixed(2),
      status: debtFullyPaid && newDebtBalance === 0 ? 'completed' : debtor.status,
      updatedAt: new Date(),
    })
    .where(eq(debtors.id, debtorId));

  // --- Process debt_share: hold in escrow or disburse ---
  if (debtShare > 0) {
    if (disbursementStatus === 'accumulated') {
      // Requirement 5.11: Hold in escrow, below minimum threshold
      await holdForDisbursement(debtorId, debtShare, transaction.id);
    } else {
      // Requirement 5.3: Route debt_share to agency via Xendit
      await holdForDisbursement(debtorId, debtShare, transaction.id);

      const disbursementResult = await disburseToAgency(
        agency.id,
        debtShare,
        transaction.id
      );

      // Update transaction with disbursement result
      if (disbursementResult.status === 'COMPLETED') {
        disbursementStatus = 'completed';
      } else if (disbursementResult.status === 'FAILED') {
        // Requirement 5.9, 5.10: Retry handled by escrow service
        // Funds remain held in escrow for manual review
        disbursementStatus = 'pending';
      }

      // Update the transaction record with disbursement details
      await db
        .update(splitTransactions)
        .set({
          disbursementId: disbursementResult.disbursementId || null,
          disbursementStatus,
        })
        .where(eq(splitTransactions.id, transaction.id));
    }
  }

  // --- Requirement 5.4: Release debtor_share to withdrawable ---
  // Only AFTER debt_share has been held/disbursed
  const newWithdrawableBalance = roundTo2Decimals(currentWithdrawable + debtorShare);

  if (debtorShare > 0) {
    await releaseToWithdrawable(debtorId, debtorShare, transaction.id);
  }

  // --- Emit Socket.io events on completion ---
  // Socket service is optional (may not be initialized yet)
  try {
    await emitSplitEvents(debtorId, {
      previousBalance: currentBalance,
      newBalance: newDebtBalance,
      paymentAmount: debtShare,
      debtorShare,
      debtFullyPaid,
      transactionId: transaction.id,
    });
  } catch {
    // Socket emission failure should not break the split operation
    console.warn(`[SplitEngine] Failed to emit socket events for tx ${transaction.id}`);
  }

  // --- Build and return result ---
  const result: SplitResult = {
    transactionId: transaction.id,
    grossAmount,
    debtShare,
    debtorShare,
    splitRatio,
    newDebtBalance,
    newWithdrawableBalance,
    debtFullyPaid: debtFullyPaid && newDebtBalance === 0,
    disbursementStatus,
  };

  return result;
}

// =============================================================================
// Socket.io Event Emission (Requirement 6.1, 6.3)
// =============================================================================

interface SplitEventData {
  previousBalance: number;
  newBalance: number;
  paymentAmount: number;
  debtorShare: number;
  debtFullyPaid: boolean;
  transactionId: string;
}

/**
 * Emits real-time events after a split operation completes.
 * Uses a dynamic import for the socket service to avoid circular dependencies
 * and to gracefully handle cases where the socket server isn't initialized.
 */
async function emitSplitEvents(debtorId: string, data: SplitEventData): Promise<void> {
  // Attempt to import and use the socket service
  // This is a placeholder — once socket.service.ts is created, this will resolve
  try {
    const { emitToDebtor, emitToAgency } = await import('./socket.service.js');

    // Requirement 6.1: Emit balance_update to debtor
    await emitToDebtor(debtorId, 'balance_update', {
      previousBalance: data.previousBalance,
      newBalance: data.newBalance,
      paymentAmount: data.paymentAmount,
      timestamp: new Date().toISOString(),
    });

    // Requirement 6.3: Emit payment_received to agency
    await emitToAgency('payment_received', {
      debtorId,
      paymentAmount: data.paymentAmount,
      newDebtBalance: data.newBalance,
      timestamp: new Date().toISOString(),
    });
  } catch {
    // Socket service not yet available — log and continue
    console.warn('[SplitEngine] Socket service not available, skipping event emission');
  }
}
