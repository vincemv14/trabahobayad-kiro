// =============================================================================
// TrabahoBayad Backend — SMS Handler Service (Semaphore PH API)
// =============================================================================

import { RETRY_CONFIG } from '../constants.js';
import type { InboundSmsPayload, SmsDeliveryResult } from '../types/index.js';
import { withRetry } from '../utils/retry.js';
import { getNlpService } from './nlp.service.js';

// --- Semaphore API Configuration ---
const SEMAPHORE_API_URL = 'https://api.semaphore.co/api/v4/messages';
const SEMAPHORE_API_KEY = process.env.SEMAPHORE_API_KEY || '';
const SEMAPHORE_SENDER_NAME = process.env.SEMAPHORE_SENDER_NAME || 'TBayad';

// --- Filipino Message Templates ---
const ONBOARDING_TEMPLATE = (link: string): string =>
  `Mabuhay! Nakita namin na hinahanap mo ang pagkakataon kumita. Mag-register na dito para makapagsimula: ${link} — TrabahoBayad`;

const PAYMENT_CONFIRMATION_TEMPLATE = (amount: number, newBalance: number): string =>
  `Magandang balita! ₱${amount.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} na ang naibayad sa iyong utang. Bagong balanse: ₱${newBalance.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}. Tuloy lang ang pagsisikap! — TrabahoBayad`;

/**
 * Receives an inbound SMS webhook payload and routes it to the NLP classifier
 * for hardship detection. The classification result is logged and can be
 * consumed by downstream trigger/routing services (see trigger.service.ts).
 *
 * @param payload - The validated inbound SMS payload from Semaphore webhook
 */
export async function handleInbound(payload: InboundSmsPayload): Promise<void> {
  const nlpService = getNlpService();
  const classification = await nlpService.classifyHardship(payload.message);

  // Log classification result for downstream processing (trigger service will consume this)
  console.log(
    `[SMS Inbound] from=${payload.from} confidence=${classification.confidence} ` +
    `isHardship=${classification.isHardship} phrases=[${classification.detectedPhrases.join(', ')}]`
  );
}

/**
 * Sends an SMS message via the Semaphore PH API with retry logic.
 *
 * Uses exponential backoff: 3 attempts, 5s base interval, 60s cap.
 *
 * @param to - The recipient phone number
 * @param message - The message body to send
 * @returns SmsDeliveryResult with success status, message ID, and attempt count
 */
export async function sendSms(to: string, message: string): Promise<SmsDeliveryResult> {
  const retryResult = await withRetry(
    async () => {
      const response = await fetch(SEMAPHORE_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          apikey: SEMAPHORE_API_KEY,
          number: to,
          message: message,
          sendername: SEMAPHORE_SENDER_NAME,
        }),
      });

      if (!response.ok) {
        const errorBody = await response.text();
        throw new Error(
          `Semaphore API error: ${response.status} ${response.statusText} — ${errorBody}`
        );
      }

      const result = await response.json();

      // Semaphore returns an array of message objects on success
      const messageData = Array.isArray(result) ? result[0] : result;

      return {
        messageId: messageData?.message_id?.toString() || messageData?.id?.toString() || undefined,
      };
    },
    RETRY_CONFIG.sms
  );

  if (retryResult.success) {
    return {
      success: true,
      messageId: retryResult.result?.messageId,
      attempts: retryResult.attempts,
    };
  }

  return {
    success: false,
    attempts: retryResult.attempts,
    error: retryResult.error?.message || 'SMS delivery failed after all retry attempts',
  };
}

/**
 * Sends an onboarding link SMS to a debtor in Filipino.
 *
 * Template: "Mabuhay! Nakita namin na hinahanap mo ang pagkakataon kumita.
 * Mag-register na dito para makapagsimula: {link} — TrabahoBayad"
 *
 * @param phoneNumber - The debtor's phone number
 * @param link - The onboarding registration link
 * @returns SmsDeliveryResult
 */
export async function sendOnboardingLink(
  phoneNumber: string,
  link: string
): Promise<SmsDeliveryResult> {
  const message = ONBOARDING_TEMPLATE(link);
  return sendSms(phoneNumber, message);
}

/**
 * Sends a payment confirmation SMS to a debtor in Filipino.
 *
 * Template: "Magandang balita! ₱{amount} na ang naibayad sa iyong utang.
 * Bagong balanse: ₱{newBalance}. Tuloy lang ang pagsisikap! — TrabahoBayad"
 *
 * @param phoneNumber - The debtor's phone number
 * @param amount - The payment amount applied to debt
 * @param newBalance - The remaining debt balance after payment
 * @returns SmsDeliveryResult
 */
export async function sendPaymentConfirmation(
  phoneNumber: string,
  amount: number,
  newBalance: number
): Promise<SmsDeliveryResult> {
  const message = PAYMENT_CONFIRMATION_TEMPLATE(amount, newBalance);
  return sendSms(phoneNumber, message);
}
