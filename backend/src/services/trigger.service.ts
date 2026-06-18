// =============================================================================
// TrabahoBayad Backend — SMS Trigger Deduplication & Routing Service
// =============================================================================

import { eq, and, inArray } from 'drizzle-orm';
import { db } from '../db/index.js';
import { smsTriggers } from '../db/schema.js';
import { HARDSHIP_CONFIDENCE_THRESHOLD } from '../constants.js';
import { sendOnboardingLink } from './sms.service.js';
import type { HardshipClassification } from '../types/index.js';

// --- Configuration ---
const ONBOARDING_BASE_URL = process.env.ONBOARDING_BASE_URL || 'https://trabahobayad.ph/onboard';

/**
 * Result of processing an SMS trigger through the deduplication and routing logic.
 */
export interface TriggerResult {
  action: 'triggered' | 'manual_review' | 'discarded';
  triggerId?: string;
  reason: string;
}

/**
 * Checks if there is an existing pending or active trigger for a phone number.
 *
 * @param phoneNumber - The debtor's phone number
 * @returns true if a duplicate trigger exists, false otherwise
 */
async function hasDuplicateTrigger(phoneNumber: string): Promise<boolean> {
  const existing = await db
    .select({ id: smsTriggers.id })
    .from(smsTriggers)
    .where(
      and(
        eq(smsTriggers.phoneNumber, phoneNumber),
        inArray(smsTriggers.status, ['pending', 'active'])
      )
    )
    .limit(1);

  return existing.length > 0;
}

/**
 * Creates a trigger record in the database.
 *
 * @param phoneNumber - The debtor's phone number
 * @param message - The original SMS message text
 * @param confidence - The NLP confidence score (0-100)
 * @param status - The trigger status to assign
 * @param isTriggered - Whether onboarding was triggered
 * @returns The ID of the created trigger record
 */
async function createTriggerRecord(
  phoneNumber: string,
  message: string,
  confidence: number,
  status: string,
  isTriggered: boolean
): Promise<string> {
  const [record] = await db
    .insert(smsTriggers)
    .values({
      phoneNumber,
      message,
      confidence: confidence.toFixed(2),
      status,
      isTriggered,
    })
    .returning({ id: smsTriggers.id });

  return record.id;
}

/**
 * Generates a unique onboarding link for a debtor based on their phone number.
 *
 * @param phoneNumber - The debtor's phone number
 * @returns The onboarding URL with a phone parameter
 */
function generateOnboardingLink(phoneNumber: string): string {
  const encodedPhone = encodeURIComponent(phoneNumber);
  return `${ONBOARDING_BASE_URL}?phone=${encodedPhone}`;
}

/**
 * Processes an inbound SMS classification through the trigger pipeline:
 *
 * 1. If confidence >= 70 AND no existing pending/active trigger → create trigger, send onboarding link
 * 2. If confidence >= 70 AND duplicate trigger exists → discard without sending
 * 3. If confidence < 70 → log to manual review queue
 *
 * Satisfies Requirements: 1.3, 1.5, 1.7, 1.8
 *
 * @param phoneNumber - The debtor's phone number (from inbound SMS)
 * @param message - The original SMS message text
 * @param classification - The NLP hardship classification result
 * @returns TriggerResult indicating what action was taken
 */
export async function processTrigger(
  phoneNumber: string,
  message: string,
  classification: HardshipClassification
): Promise<TriggerResult> {
  const { confidence } = classification;

  // Below threshold → manual review queue (Requirement 1.5)
  if (confidence < HARDSHIP_CONFIDENCE_THRESHOLD) {
    const triggerId = await createTriggerRecord(
      phoneNumber,
      message,
      confidence,
      'manual_review',
      false
    );

    console.log(
      `[Trigger] Manual review: phone=${phoneNumber} confidence=${confidence} triggerId=${triggerId}`
    );

    return {
      action: 'manual_review',
      triggerId,
      reason: `Confidence ${confidence} below threshold ${HARDSHIP_CONFIDENCE_THRESHOLD}`,
    };
  }

  // Confidence >= threshold — check for duplicates (Requirement 1.8)
  const isDuplicate = await hasDuplicateTrigger(phoneNumber);

  if (isDuplicate) {
    console.log(
      `[Trigger] Discarded duplicate: phone=${phoneNumber} confidence=${confidence}`
    );

    return {
      action: 'discarded',
      reason: 'Duplicate trigger — pending/active trigger already exists for this phone number',
    };
  }

  // No duplicate, confidence is high — create trigger and send onboarding link (Requirement 1.3, 1.4)
  const triggerId = await createTriggerRecord(
    phoneNumber,
    message,
    confidence,
    'pending',
    true
  );

  const link = generateOnboardingLink(phoneNumber);
  const deliveryResult = await sendOnboardingLink(phoneNumber, link);

  if (deliveryResult.success) {
    // Update trigger status to active on successful delivery
    await db
      .update(smsTriggers)
      .set({ status: 'active' })
      .where(eq(smsTriggers.id, triggerId));

    console.log(
      `[Trigger] Onboarding sent: phone=${phoneNumber} confidence=${confidence} ` +
      `triggerId=${triggerId} messageId=${deliveryResult.messageId}`
    );
  } else {
    // All retries exhausted — log to manual review queue (Requirement 1.7)
    await db
      .update(smsTriggers)
      .set({
        status: 'manual_review',
        retryCount: deliveryResult.attempts,
      })
      .where(eq(smsTriggers.id, triggerId));

    console.log(
      `[Trigger] Delivery failed, moved to manual review: phone=${phoneNumber} ` +
      `attempts=${deliveryResult.attempts} error=${deliveryResult.error}`
    );
  }

  return {
    action: 'triggered',
    triggerId,
    reason: `Onboarding ${deliveryResult.success ? 'sent' : 'failed — moved to manual review'}`,
  };
}
