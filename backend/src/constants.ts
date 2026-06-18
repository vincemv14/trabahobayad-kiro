// =============================================================================
// TrabahoBayad Backend — Business Rule Constants
// =============================================================================

import type { RetryConfig } from './types';

// --- Debt Amount Validation (Requirement 2.7) ---
export const MIN_DEBT = 1000;              // ₱1,000
export const MAX_DEBT = 10_000_000;        // ₱10,000,000

// --- Split Ratio Configuration (Requirement 5.1) ---
export const DEFAULT_SPLIT_RATIO = 0.70;   // 70% to debt, 30% to debtor
export const MIN_SPLIT_RATIO = 0.50;       // Minimum allowed split ratio
export const MAX_SPLIT_RATIO = 0.90;       // Maximum allowed split ratio

// --- Withdrawal Configuration (Requirement 9.3) ---
export const MIN_WITHDRAWAL = 100;         // ₱100 minimum withdrawal

// --- Xendit Disbursement Threshold ---
export const XENDIT_MIN_DISBURSEMENT = 100; // ₱100 minimum Xendit disbursement

// --- NLP Classifier Threshold (Requirement 1.3) ---
export const HARDSHIP_CONFIDENCE_THRESHOLD = 70;

// --- Gig Feed Configuration (Requirement 3.3) ---
export const MAX_GIG_FEED_SIZE = 10;
export const MIN_GIG_SCORE_DISPLAY = 0;    // Minimum score to appear in feed (> 0)
export const NO_GIGS_THRESHOLD = 30;       // Show "no matching gigs" message below this

// --- Gig Scoring Weights (Requirement 3.2) ---
export const GIG_SCORING_WEIGHTS = {
  skillsMatch: 0.40,           // 40%
  deviceCompatibility: 0.25,   // 25%
  provinceProximity: 0.20,     // 20%
  tierLevel: 0.15,             // 15%
} as const;

// --- Collection Holiday (Requirement 7.1) ---
export const COLLECTION_HOLIDAY_DAYS = 30;

// --- Onboarding Configuration (Requirement 2.1, 2.2) ---
export const MIN_SKILLS = 1;
export const MAX_SKILLS = 12;
export const MIN_HOURS_PER_DAY = 1;
export const MAX_HOURS_PER_DAY = 8;
export const MAX_CREDITOR_NAME_LENGTH = 255;
export const MAX_REASONING_LENGTH = 150;   // Gig reasoning max chars

// --- Pagination ---
export const AGENCY_PAGE_SIZE = 25;
export const WALLET_TRANSACTION_PAGE_SIZE = 20;
export const MAX_NLP_TRIGGERS_DISPLAY = 50;

// --- Retry Configuration (Design Document Error Handling) ---
export const RETRY_CONFIG: RetryConfig = {
  sms: {
    maxRetries: 3,
    baseInterval: 5_000,       // 5 seconds
    cap: 60_000,               // 60 seconds
    strategy: 'exponential',
  },
  xenditVa: {
    maxRetries: 3,
    baseInterval: 5_000,       // 5 seconds
    cap: 60_000,               // 60 seconds
    strategy: 'exponential',
  },
  xenditDisbursement: {
    maxRetries: 3,
    baseInterval: 30_000,      // 30 seconds
    cap: 240_000,              // 240 seconds (4 minutes)
    strategy: 'exponential',
  },
  socket: {
    maxRetries: 5,
    baseInterval: 1_000,       // 1 second
    cap: 30_000,               // 30 seconds
    strategy: 'exponential',
  },
  database: {
    maxRetries: 3,
    baseInterval: 1_000,       // 1 second
    cap: 1_000,                // Fixed (no escalation)
    strategy: 'fixed',
  },
};
