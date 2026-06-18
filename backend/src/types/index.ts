// =============================================================================
// TrabahoBayad Backend — Shared Types
// =============================================================================

// --- SMS Service Types ---

export interface InboundSmsPayload {
  from: string;          // Phone number
  message: string;       // Raw SMS text
  timestamp: string;     // ISO 8601
}

export interface SmsDeliveryResult {
  success: boolean;
  messageId?: string;
  attempts: number;
  error?: string;
}

// --- NLP Classifier Types ---

export interface HardshipClassification {
  isHardship: boolean;
  confidence: number;    // 0-100
  detectedPhrases: string[];
  rawResponse: string;   // Claude response for logging
}

// --- Gig Matcher Types ---

export interface GigMatchFactors {
  skillsMatch: number;
  deviceCompatibility: number;
  provinceProximity: number;
  tierLevel: number;
}

export interface GigMatch {
  gigId: string;
  score: number;         // 0-100
  reasoning: string;     // Filipino, max 150 chars
  factors: GigMatchFactors;
}

// --- Split Engine Types ---

export type DisbursementStatus = 'completed' | 'pending' | 'accumulated';

export interface SplitResult {
  transactionId: string;
  grossAmount: number;
  debtShare: number;
  debtorShare: number;
  splitRatio: number;
  newDebtBalance: number;
  newWithdrawableBalance: number;
  debtFullyPaid: boolean;
  disbursementStatus: DisbursementStatus;
}

// --- Escrow / Xendit Types ---

export interface EscrowTransaction {
  id: string;
  debtorId: string;
  amount: number;
  reference: string;
  type: 'deposit' | 'hold' | 'release' | 'disbursement';
  createdAt: string;     // ISO 8601
}

export interface DisbursementResult {
  disbursementId: string;
  status: 'PENDING' | 'COMPLETED' | 'FAILED';
  attempts: number;
}

export interface VirtualAccount {
  id: string;
  debtorId: string;
  externalId: string;
  bankCode: string;
  accountNumber: string;
  name: string;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt: string;
}

// --- Collection Holiday Types ---

export interface CollectionHoliday {
  debtorId: string;
  activatedAt: Date;
  lastActivityAt: Date;
  expiresAt: Date;
  isActive: boolean;
}

// --- Socket.io Event Payload Types ---

export interface BalanceUpdatePayload {
  previousBalance: number;
  newBalance: number;
  paymentAmount: number;
  timestamp: string;     // ISO 8601
}

export interface PaymentReceivedPayload {
  debtorId: string;
  debtorName: string;
  paymentAmount: number;
  newDebtBalance: number;
  timestamp: string;     // ISO 8601
}

export interface HolidayUpdatePayload {
  debtorId: string;
  isActive: boolean;
  remainingDays: number;
  expiresAt: string;     // ISO 8601
}

// --- Error Handling Types ---

export enum ErrorSeverity {
  LOW = 'low',           // UI display issues, non-critical
  MEDIUM = 'medium',     // Degraded functionality, retry possible
  HIGH = 'high',         // Financial operation failure, requires intervention
  CRITICAL = 'critical', // Data integrity at risk
}

export interface PlatformError {
  code: string;
  severity: ErrorSeverity;
  message: string;         // English (internal)
  userMessage?: string;    // Filipino (debtor-facing)
  retryable: boolean;
  context: Record<string, unknown>;
}

// --- Retry Configuration Types ---

export interface RetryServiceConfig {
  maxRetries: number;
  baseInterval: number;   // milliseconds
  cap: number;            // milliseconds
  strategy: 'exponential' | 'fixed';
}

export interface RetryConfig {
  sms: RetryServiceConfig;
  xenditVa: RetryServiceConfig;
  xenditDisbursement: RetryServiceConfig;
  socket: RetryServiceConfig;
  database: RetryServiceConfig;
}

// --- Device Types ---

export type DeviceType = 'basic_android' | 'smartphone' | 'laptop';

// --- Debtor Status ---

export type DebtorStatus = 'onboarding' | 'active' | 'holiday' | 'completed' | 'inactive';
