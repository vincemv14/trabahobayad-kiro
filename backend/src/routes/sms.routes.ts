// =============================================================================
// TrabahoBayad Backend — SMS Inbound Route (Semaphore Webhook)
// =============================================================================
// POST /api/sms/inbound — Receives Semaphore webhook, routes to NLP classifier
// then trigger service for hardship detection and onboarding flow.
//
// Requirements: 1.4
// =============================================================================

import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { getNlpService } from '../services/nlp.service.js';
import { processTrigger } from '../services/trigger.service.js';

const router = Router();

// --- Zod Validation Schema for Semaphore Webhook Payload ---
const inboundSmsSchema = z.object({
  from: z.string().min(1, 'Phone number is required'),
  message: z.string().min(1, 'Message body is required'),
  timestamp: z.string().optional().default(() => new Date().toISOString()),
});

/**
 * POST /api/sms/inbound
 *
 * Receives an inbound SMS from Semaphore's webhook. Validates the payload,
 * classifies the message using the NLP service, and routes it through the
 * trigger service for deduplication and onboarding link delivery.
 */
router.post('/inbound', async (req: Request, res: Response): Promise<void> => {
  try {
    // Validate incoming webhook payload
    const parsed = inboundSmsSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid webhook payload',
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const { from, message } = parsed.data;

    // Classify the message using NLP service
    const nlpService = getNlpService();
    const classification = await nlpService.classifyHardship(message);

    // Process through trigger service (deduplication, routing, SMS delivery)
    const triggerResult = await processTrigger(from, message, classification);

    res.status(200).json({
      success: true,
      action: triggerResult.action,
      triggerId: triggerResult.triggerId,
      reason: triggerResult.reason,
    });
  } catch (error) {
    console.error('[SMS Route] Error processing inbound SMS:', error);
    res.status(500).json({
      error: 'Internal server error processing inbound SMS',
    });
  }
});

export default router;
