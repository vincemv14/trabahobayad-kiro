// =============================================================================
// TrabahoBayad Backend — Escrow Wallet Service
// =============================================================================
// Manages the escrow wallet that holds all debtor funds. Money NEVER goes to
// the debtor's GCash first — the escrow wallet holds and splits all funds.
//
// Requirements: 4.1, 4.2, 4.3, 4.4, 4.5
// =============================================================================

import { eq, sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import { debtors, walletTransactions } from '../db/schema.js';
import { withRetry } from '../utils/retry.js';
import { RETRY_CONFIG } from '../constants.js';
import type {
  VirtualAccount,
  EscrowTransaction,
  DisbursementResult,
} from '../types/index.js';

// =============================================================================
// Xendit API Client (sandbox mode)
// =============================================================================

const XENDIT_BASE_URL = 'https://api.xendit.co';

function getXenditHeaders(): Record<string, string> {
  const secretKey = process.env.XENDIT_SECRET_KEY;
  if (!secretKey) {
    throw new Error('XENDIT_SECRET_KEY environment variable is not set');
  }

  const encoded = Buffer.from(`${secretKey}:`).toString('base64');
  return {
    Authorization: `Basic ${encoded}`,
    'Content-Type': 'application/json',
  };
}

// =============================================================================
// Escrow Service Implementation
// =============================================================================

/**
 * Creates a Xendit virtual account for a debtor with retry logic.
 * The VA is used to receive earnings deposits into escrow.
 */
export async function createVirtualAccount(debtorId: string): Promise<VirtualAccount> {
  const externalId = `trabahobayad-${debtorId}-${Date.now()}`;

  const retryResult = await withRetry(async () => {
    const response = await fetch(`${XENDIT_BASE_URL}/callback_virtual_accounts`, {
      method: 'POST',
      headers: getXenditHeaders(),
      body: JSON.stringify({
        external_id: externalId,
        bank_code: 'BPI',
        name: `TrabahoBayad Escrow ${debtorId.slice(0, 8)}`,
        is_closed: false,
        is_single_use: false,
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`Xendit VA creation failed (${response.status}): ${errorBody}`);
    }

    return response.json();
  }, RETRY_CONFIG.xenditVa);

  if (!retryResult.success || !retryResult.result) {
    throw new Error(
      `Failed to create virtual account after ${retryResult.attempts} attempts: ${retryResult.error?.message}`
    );
  }

  const xenditVa = retryResult.result as Record<string, unknown>;

  // Store VA ID on the debtor record
  await db
    .update(debtors)
    .set({
      xenditVaId: xenditVa.id as string,
      updatedAt: new Date(),
    })
    .where(eq(debtors.id, debtorId));

  const virtualAccount: VirtualAccount = {
    id: xenditVa.id as string,
    debtorId,
    externalId: xenditVa.external_id as string,
    bankCode: xenditVa.bank_code as string,
    accountNumber: xenditVa.account_number as string,
    name: xenditVa.name as string,
    status: 'ACTIVE',
    createdAt: new Date().toISOString(),
  };

  return virtualAccount;
}

/**
 * Records an earnings deposit into escrow. This MUST happen before any split
 * calculation — all money enters escrow first.
 */
export async function deposit(
  debtorId: string,
  amount: number,
  reference: string
): Promise<EscrowTransaction> {
  // Record escrow transaction BEFORE any split
  const [transaction] = await db
    .insert(walletTransactions)
    .values({
      debtorId,
      type: 'earning',
      amount: amount.toFixed(2),
      reference,
      status: 'completed',
    })
    .returning();

  const escrowTransaction: EscrowTransaction = {
    id: transaction.id,
    debtorId,
    amount,
    reference,
    type: 'deposit',
    createdAt: transaction.createdAt,
  };

  return escrowTransaction;
}

/**
 * Holds the debt_share in escrow pending disbursement to the agency.
 * This is recorded as a separate wallet transaction with type 'hold'.
 */
export async function holdForDisbursement(
  debtorId: string,
  amount: number,
  txId: string
): Promise<void> {
  await db.insert(walletTransactions).values({
    debtorId,
    type: 'split',
    amount: amount.toFixed(2),
    debtPortion: amount.toFixed(2),
    debtorPortion: '0.00',
    reference: `hold-${txId}`,
    status: 'held',
  });
}

/**
 * Disburses funds to the agency via Xendit with exponential backoff retry.
 * Uses 30s base interval, 240s cap, 3 retry attempts as specified.
 */
export async function disburseToAgency(
  agencyId: string,
  amount: number,
  txId: string
): Promise<DisbursementResult> {
  const retryResult = await withRetry(async () => {
    const response = await fetch(`${XENDIT_BASE_URL}/disbursements`, {
      method: 'POST',
      headers: getXenditHeaders(),
      body: JSON.stringify({
        external_id: `disbursement-${txId}`,
        amount,
        bank_code: 'BPI',
        account_holder_name: `Agency ${agencyId.slice(0, 8)}`,
        account_number: agencyId, // In production, lookup from agencies table
        description: `TrabahoBayad debt payment - TX ${txId}`,
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`Xendit disbursement failed (${response.status}): ${errorBody}`);
    }

    return response.json();
  }, RETRY_CONFIG.xenditDisbursement);

  if (!retryResult.success || !retryResult.result) {
    // Disbursement failed after all retries — funds remain in escrow
    return {
      disbursementId: '',
      status: 'FAILED',
      attempts: retryResult.attempts,
    };
  }

  const xenditResult = retryResult.result as Record<string, unknown>;

  return {
    disbursementId: xenditResult.id as string,
    status: (xenditResult.status as string) === 'COMPLETED' ? 'COMPLETED' : 'PENDING',
    attempts: retryResult.attempts,
  };
}

/**
 * Releases the debtor_share to the debtor's withdrawable balance.
 * This only happens AFTER the debt_share has been successfully held in
 * escrow or disbursed (Requirement 4.4).
 */
export async function releaseToWithdrawable(
  debtorId: string,
  amount: number,
  txId: string
): Promise<void> {
  // Update withdrawable balance on the debtor record
  await db
    .update(debtors)
    .set({
      withdrawableBalance: sql`${debtors.withdrawableBalance} + ${amount.toFixed(2)}::numeric`,
      updatedAt: new Date(),
    })
    .where(eq(debtors.id, debtorId));

  // Record the release transaction
  await db.insert(walletTransactions).values({
    debtorId,
    type: 'split',
    amount: amount.toFixed(2),
    debtPortion: '0.00',
    debtorPortion: amount.toFixed(2),
    reference: `release-${txId}`,
    status: 'completed',
  });
}
