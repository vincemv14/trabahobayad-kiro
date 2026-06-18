// =============================================================================
// TrabahoBayad Backend — Debtor Onboarding Routes
// =============================================================================
// POST   /api/onboarding/start     — Validates phone, checks existing profile, returns current step
// PUT    /api/onboarding/step/:step — Saves step data (1=skills, 2=availability, 3=debt info)
// POST   /api/onboarding/complete   — Creates debtor profile, Xendit VA, returns debtor ID
//
// Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8
// =============================================================================

import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { debtors } from '../db/schema.js';
import { createVirtualAccount } from '../services/escrow.service.js';
import {
  MIN_SKILLS,
  MAX_SKILLS,
  MIN_HOURS_PER_DAY,
  MAX_HOURS_PER_DAY,
  MIN_DEBT,
  MAX_DEBT,
  MAX_CREDITOR_NAME_LENGTH,
} from '../constants.js';

const router = Router();

// =============================================================================
// Zod Validation Schemas
// =============================================================================

// Step 1: Skill Selection (Requirement 2.1)
const step1Schema = z.object({
  skills: z
    .array(z.string().min(1).max(50))
    .min(MIN_SKILLS, `At least ${MIN_SKILLS} skill required`)
    .max(MAX_SKILLS, `Maximum ${MAX_SKILLS} skills allowed`),
});

// Step 2: Availability (Requirement 2.2)
const step2Schema = z.object({
  hoursPerDay: z
    .number()
    .int('Hours must be a whole number')
    .min(MIN_HOURS_PER_DAY, `Minimum ${MIN_HOURS_PER_DAY} hour`)
    .max(MAX_HOURS_PER_DAY, `Maximum ${MAX_HOURS_PER_DAY} hours`),
  deviceType: z.enum(['basic_android', 'smartphone', 'laptop']),
  province: z.string().min(1, 'Province is required').max(100),
});

// Step 3: Debt Information (Requirement 2.3)
const step3Schema = z.object({
  debtAmount: z
    .number()
    .min(MIN_DEBT, `Minimum debt amount is ₱${MIN_DEBT.toLocaleString()}`)
    .max(MAX_DEBT, `Maximum debt amount is ₱${MAX_DEBT.toLocaleString()}`),
  creditorName: z
    .string()
    .max(MAX_CREDITOR_NAME_LENGTH, `Maximum ${MAX_CREDITOR_NAME_LENGTH} characters`)
    .optional()
    .nullable(),
  splitRatio: z.union([z.literal(0.70), z.literal(0.80)]),
});

// Start onboarding request schema
const startSchema = z.object({
  phoneNumber: z.string().min(1, 'Phone number is required'),
});

// =============================================================================
// In-memory onboarding progress store (per phone number)
// In production, this would use Redis or a database table.
// =============================================================================

interface OnboardingProgress {
  phoneNumber: string;
  currentStep: number;
  step1Data?: z.infer<typeof step1Schema>;
  step2Data?: z.infer<typeof step2Schema>;
  step3Data?: z.infer<typeof step3Schema>;
  updatedAt: string;
}

const onboardingStore = new Map<string, OnboardingProgress>();

// =============================================================================
// Route Handlers
// =============================================================================

/**
 * POST /api/onboarding/start
 *
 * Validates phone number, checks for an existing debtor profile.
 * If no profile exists, initializes onboarding progress at step 1.
 * If onboarding is in progress, returns the current step for resumption.
 * (Requirement 2.5 — resume from last completed step)
 */
router.post('/start', async (req: Request, res: Response): Promise<void> => {
  try {
    const parsed = startSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        error: 'Validation failed',
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const { phoneNumber } = parsed.data;

    // Check if debtor already has a completed profile
    const existingDebtor = await db
      .select({ id: debtors.id, status: debtors.status, onboardingStep: debtors.onboardingStep })
      .from(debtors)
      .where(eq(debtors.phoneNumber, phoneNumber))
      .limit(1);

    if (existingDebtor.length > 0 && existingDebtor[0].status !== 'onboarding') {
      res.status(409).json({
        error: 'Debtor profile already exists',
        debtorId: existingDebtor[0].id,
        status: existingDebtor[0].status,
      });
      return;
    }

    // Check for existing onboarding progress (Requirement 2.5 — resumption)
    const existingProgress = onboardingStore.get(phoneNumber);

    if (existingProgress) {
      res.status(200).json({
        success: true,
        phoneNumber,
        currentStep: existingProgress.currentStep,
        message: 'Resuming onboarding from last completed step',
      });
      return;
    }

    // Initialize new onboarding progress
    const progress: OnboardingProgress = {
      phoneNumber,
      currentStep: 1,
      updatedAt: new Date().toISOString(),
    };

    onboardingStore.set(phoneNumber, progress);

    res.status(200).json({
      success: true,
      phoneNumber,
      currentStep: 1,
      message: 'Onboarding started',
    });
  } catch (error) {
    console.error('[Onboarding] Error starting onboarding:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * PUT /api/onboarding/step/:step
 *
 * Saves data for a specific onboarding step.
 * Step 1: Skills (Requirement 2.1)
 * Step 2: Availability — hours, device, province (Requirement 2.2)
 * Step 3: Debt info — amount, creditor, split ratio (Requirement 2.3)
 *
 * Validates input with Zod and advances the current step on success.
 */
router.put('/step/:step', async (req: Request, res: Response): Promise<void> => {
  try {
    const stepNumber = parseInt(req.params.step, 10);

    if (isNaN(stepNumber) || stepNumber < 1 || stepNumber > 3) {
      res.status(400).json({ error: 'Invalid step. Must be 1, 2, or 3.' });
      return;
    }

    // Identify the debtor by phone number in body
    const phoneNumber = req.body.phoneNumber;
    if (!phoneNumber || typeof phoneNumber !== 'string') {
      res.status(400).json({ error: 'phoneNumber is required in request body' });
      return;
    }

    // Retrieve onboarding progress
    const progress = onboardingStore.get(phoneNumber);
    if (!progress) {
      res.status(404).json({
        error: 'No onboarding in progress. Call POST /api/onboarding/start first.',
      });
      return;
    }

    // Validate step data based on the step number
    let validatedData: unknown;

    switch (stepNumber) {
      case 1: {
        const parsed = step1Schema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: 'Step 1 validation failed',
            details: parsed.error.flatten().fieldErrors,
          });
          return;
        }
        validatedData = parsed.data;
        progress.step1Data = parsed.data;
        break;
      }
      case 2: {
        const parsed = step2Schema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: 'Step 2 validation failed',
            details: parsed.error.flatten().fieldErrors,
          });
          return;
        }
        validatedData = parsed.data;
        progress.step2Data = parsed.data;
        break;
      }
      case 3: {
        const parsed = step3Schema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: 'Step 3 validation failed',
            details: parsed.error.flatten().fieldErrors,
          });
          return;
        }
        validatedData = parsed.data;
        progress.step3Data = parsed.data;
        break;
      }
    }

    // Advance to the next step
    progress.currentStep = Math.min(stepNumber + 1, 4); // 4 means all steps done
    progress.updatedAt = new Date().toISOString();
    onboardingStore.set(phoneNumber, progress);

    res.status(200).json({
      success: true,
      step: stepNumber,
      currentStep: progress.currentStep,
      data: validatedData,
      message: `Step ${stepNumber} saved successfully`,
    });
  } catch (error) {
    console.error('[Onboarding] Error saving step:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * POST /api/onboarding/complete
 *
 * Finalizes onboarding: validates all steps are complete, creates debtor profile
 * in the database, creates a Xendit virtual account, and returns the debtor ID.
 * (Requirements 2.4, 4.1)
 */
router.post('/complete', async (req: Request, res: Response): Promise<void> => {
  try {
    const phoneNumber = req.body.phoneNumber;
    if (!phoneNumber || typeof phoneNumber !== 'string') {
      res.status(400).json({ error: 'phoneNumber is required in request body' });
      return;
    }

    // Retrieve onboarding progress
    const progress = onboardingStore.get(phoneNumber);
    if (!progress) {
      res.status(404).json({
        error: 'No onboarding in progress. Call POST /api/onboarding/start first.',
      });
      return;
    }

    // Verify all steps are complete
    if (!progress.step1Data || !progress.step2Data || !progress.step3Data) {
      const missingSteps: number[] = [];
      if (!progress.step1Data) missingSteps.push(1);
      if (!progress.step2Data) missingSteps.push(2);
      if (!progress.step3Data) missingSteps.push(3);

      res.status(400).json({
        error: 'Onboarding incomplete',
        missingSteps,
        message: `Please complete steps: ${missingSteps.join(', ')}`,
      });
      return;
    }

    // Create debtor profile in the database (Requirement 2.4)
    const [newDebtor] = await db
      .insert(debtors)
      .values({
        phoneNumber: progress.phoneNumber,
        skills: progress.step1Data.skills,
        hoursPerDay: progress.step2Data.hoursPerDay,
        deviceType: progress.step2Data.deviceType,
        province: progress.step2Data.province,
        debtAmount: progress.step3Data.debtAmount.toFixed(2),
        currentBalance: progress.step3Data.debtAmount.toFixed(2),
        creditorName: progress.step3Data.creditorName || null,
        splitRatio: progress.step3Data.splitRatio.toFixed(2),
        status: 'active',
        onboardingStep: 3,
      })
      .returning({ id: debtors.id });

    // Create Xendit virtual account for escrow (Requirement 4.1)
    let virtualAccount = null;
    try {
      virtualAccount = await createVirtualAccount(newDebtor.id);
    } catch (vaError) {
      // VA creation failed — debtor is created but VA needs retry
      // The escrow service handles retries internally
      console.error(
        `[Onboarding] VA creation failed for debtor ${newDebtor.id}:`,
        vaError
      );
    }

    // Clean up onboarding progress
    onboardingStore.delete(phoneNumber);

    res.status(201).json({
      success: true,
      debtorId: newDebtor.id,
      virtualAccount: virtualAccount
        ? {
            id: virtualAccount.id,
            bankCode: virtualAccount.bankCode,
            accountNumber: virtualAccount.accountNumber,
          }
        : null,
      message: 'Onboarding complete. Welcome to TrabahoBayad!',
    });
  } catch (error) {
    console.error('[Onboarding] Error completing onboarding:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
