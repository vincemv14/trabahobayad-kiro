# Design Document: TrabahoBayad MVP

## Overview

TrabahoBayad MVP is an AI-powered debt rehabilitation platform for the Philippine market that transforms hardship SMS messages into earning opportunities. The system implements a complete pipeline: SMS trigger → NLP classification → debtor onboarding → AI gig matching → escrow wallet → auto-split → real-time dashboard updates.

The architecture follows a client-server model with a React SPA frontend (mobile-first, 375px) and a Node.js/Express backend. The backend owns all financial logic (split calculations, escrow management) and integrates with external services: Anthropic Claude for NLP/matching, Xendit for payments/virtual accounts, and Semaphore PH for SMS. Real-time updates flow via Socket.io. All data persists in Neon PostgreSQL via Drizzle ORM.

**Key Design Decisions:**
- **Backend-only financial logic**: Split calculations never execute on the frontend — the server is the single source of truth for money operations.
- **Escrow-first flow**: Earnings always land in the escrow wallet before any split, ensuring debt payments cannot be bypassed.
- **Event-driven architecture**: Split completions emit Socket.io events that update both debtor and agency dashboards in real-time.
- **Dual-language UI**: Filipino for all debtor-facing screens, English for the agency dashboard — enforced at the component level.

## Architecture

```mermaid
graph TB
    subgraph Frontend ["Frontend (React + Vite — Vercel)"]
        LP[Landing Page]
        OW[Onboarding Wizard]
        DD[Debtor Dashboard]
        WS[Wallet Screen]
        AD[Agency Dashboard]
        DP[Demo Panel]
    end

    subgraph Backend ["Backend (Node.js + Express — Railway)"]
        API[REST API Layer]
        SMS_H[SMS Handler]
        NLP[NLP Classifier - Claude]
        GM[Gig Matcher - Claude]
        SE[Split Engine]
        EW[Escrow Wallet Service]
        WD[Withdrawal Service]
        CH[Collection Holiday Service]
        RT[Socket.io Server]
    end

    subgraph External ["External Services"]
        SEM[Semaphore PH API]
        XEN[Xendit API - Sandbox]
        CLAUDE[Anthropic Claude API]
        DB[(Neon PostgreSQL)]
    end

    LP --> API
    OW --> API
    DD --> RT
    WS --> API
    AD --> RT
    DP --> API

    API --> SMS_H
    SMS_H --> NLP
    NLP --> CLAUDE
    API --> GM
    GM --> CLAUDE
    API --> SE
    SE --> EW
    EW --> XEN
    API --> WD
    WD --> XEN
    SMS_H --> SEM
    SE --> RT
    CH --> RT

    API --> DB
    SE --> DB
    EW --> DB
    CH --> DB
```

### Request Flow — Split Engine Pipeline

```mermaid
sequenceDiagram
    participant Task as Gig Task
    participant API as Express API
    participant SE as Split Engine
    participant EW as Escrow Wallet
    participant XEN as Xendit API
    participant DB as PostgreSQL
    participant WS as Socket.io
    participant DD as Debtor Dashboard
    participant AD as Agency Dashboard

    Task->>API: POST /api/tasks/:id/complete
    API->>SE: processSplit(debtorId, grossAmount)
    SE->>DB: Get debtor splitRatio, debtBalance
    SE->>SE: Calculate debt_share, debtor_share
    SE->>EW: holdFunds(grossAmount)
    EW->>DB: Record escrow transaction
    SE->>XEN: createDisbursement(debt_share, agencyAccount)
    XEN-->>SE: disbursement_id (PENDING)
    SE->>DB: Update debtBalance -= debt_share
    SE->>DB: Update withdrawableBalance += debtor_share
    SE->>DB: Record split transaction
    SE->>WS: emit("balance_update", {debtorId, prevBalance, newBalance, amount})
    SE->>WS: emit("payment_received", {agencyId, debtorId, amount, newBalance})
    WS->>DD: balance_update event
    WS->>AD: payment_received event
```

## Components and Interfaces

### Backend Services

#### 1. SMS Handler (`/backend/src/services/sms.service.ts`)

Manages inbound/outbound SMS via Semaphore PH API.

```typescript
interface SmsService {
  // Receives webhook payload from Semaphore, routes to NLP
  handleInbound(payload: InboundSmsPayload): Promise<void>;
  // Sends SMS with retry logic (3 attempts, exponential backoff 5s base, 60s cap)
  sendSms(to: string, message: string): Promise<SmsDeliveryResult>;
  // Sends onboarding link in Filipino
  sendOnboardingLink(phoneNumber: string, link: string): Promise<SmsDeliveryResult>;
  // Sends encouraging payment confirmation in Filipino
  sendPaymentConfirmation(phoneNumber: string, amount: number, newBalance: number): Promise<SmsDeliveryResult>;
}

interface InboundSmsPayload {
  from: string;          // Phone number
  message: string;       // Raw SMS text
  timestamp: string;     // ISO 8601
}

interface SmsDeliveryResult {
  success: boolean;
  messageId?: string;
  attempts: number;
  error?: string;
}
```

#### 2. NLP Classifier (`/backend/src/services/nlp.service.ts`)

Uses Claude API to classify hardship signals in SMS messages.

```typescript
interface NlpService {
  // Classifies SMS text for hardship signals, returns confidence 0-100
  classifyHardship(message: string): Promise<HardshipClassification>;
}

interface HardshipClassification {
  isHardship: boolean;
  confidence: number;    // 0-100
  detectedPhrases: string[];
  rawResponse: string;   // Claude response for logging
}
```

**Claude Prompt Strategy**: The classifier uses a structured prompt with examples of hardship phrases in Filipino/English ("walang trabaho", "wala akong trabaho", "unemployed", "walang pera", "di ko kaya magbayad") and returns a JSON response with confidence scoring.

#### 3. Gig Matcher (`/backend/src/services/gig-matcher.service.ts`)

Uses Claude API to score gigs against debtor profiles.

```typescript
interface GigMatcherService {
  // Scores all active gigs for a debtor, returns top 10 above score 0
  matchGigs(debtorId: string): Promise<GigMatch[]>;
  // Re-scores gigs for all active debtors (called when new gigs added)
  rescoreAll(): Promise<void>;
}

interface GigMatch {
  gigId: string;
  score: number;         // 0-100
  reasoning: string;     // Filipino, max 150 chars
  factors: {
    skillsMatch: number;
    deviceCompatibility: number;
    provinceProximity: number;
    tierLevel: number;
  };
}
```

**Scoring Weights**: skills_match (40%) + device_compatibility (25%) + province_proximity (20%) + tier_level (15%) = 100%.

#### 4. Split Engine (`/backend/src/services/split-engine.service.ts`)

The core financial logic. Runs exclusively on the backend.

```typescript
interface SplitEngineService {
  // Processes a split for deposited earnings
  processSplit(debtorId: string, grossAmount: number): Promise<SplitResult>;
  // Validates that a split request originated from the backend
  validateOrigin(request: Request): boolean;
}

interface SplitResult {
  transactionId: string;
  grossAmount: number;
  debtShare: number;
  debtorShare: number;
  splitRatio: number;
  newDebtBalance: number;
  newWithdrawableBalance: number;
  debtFullyPaid: boolean;
  disbursementStatus: 'completed' | 'pending' | 'accumulated';
}
```

**Split Rules**:
- `debt_share = gross_amount * split_ratio` (default 0.70, range 0.50–0.90)
- `debtor_share = gross_amount - debt_share`
- If `remaining_debt <= debt_share`: `debt_share = remaining_debt`, surplus → withdrawable
- Debt balance NEVER goes below 0
- If debt_share < Xendit minimum threshold: accumulate in escrow, don't disburse

#### 5. Escrow Wallet Service (`/backend/src/services/escrow.service.ts`)

```typescript
interface EscrowService {
  // Creates Xendit virtual account for a debtor
  createVirtualAccount(debtorId: string): Promise<VirtualAccount>;
  // Deposits earnings into escrow (before split)
  deposit(debtorId: string, amount: number, reference: string): Promise<EscrowTransaction>;
  // Holds debt_share in escrow pending disbursement
  holdForDisbursement(debtorId: string, amount: number, txId: string): Promise<void>;
  // Releases funds via Xendit disbursement to agency
  disburseToAgency(agencyId: string, amount: number, txId: string): Promise<DisbursementResult>;
  // Releases debtor_share to withdrawable balance
  releaseToWithdrawable(debtorId: string, amount: number, txId: string): Promise<void>;
}

interface DisbursementResult {
  disbursementId: string;
  status: 'PENDING' | 'COMPLETED' | 'FAILED';
  attempts: number;
}
```

#### 6. Collection Holiday Service (`/backend/src/services/collection-holiday.service.ts`)

```typescript
interface CollectionHolidayService {
  // Activates holiday on first task completion (one-time only)
  activate(debtorId: string): Promise<CollectionHoliday | null>;
  // Checks if debtor has active holiday
  isActive(debtorId: string): Promise<boolean>;
  // Resets inactivity timer on gig completion
  resetTimer(debtorId: string): Promise<void>;
  // Checks and expires stale holidays (cron job)
  expireInactive(): Promise<string[]>;
  // Blocks collection action if holiday active
  canCollect(debtorId: string): Promise<{ allowed: boolean; expiryDate?: Date }>;
}

interface CollectionHoliday {
  debtorId: string;
  activatedAt: Date;
  lastActivityAt: Date;
  expiresAt: Date;
  isActive: boolean;
}
```

#### 7. Socket.io Server (`/backend/src/services/socket.service.ts`)

```typescript
interface SocketService {
  // Emits balance update to debtor's connected session
  emitBalanceUpdate(debtorId: string, data: BalanceUpdatePayload): void;
  // Emits payment received to agency's connected session
  emitPaymentReceived(agencyId: string, data: PaymentReceivedPayload): void;
  // Emits holiday status change
  emitHolidayUpdate(debtorId: string, data: HolidayUpdatePayload): void;
}

interface BalanceUpdatePayload {
  previousBalance: number;
  newBalance: number;
  paymentAmount: number;
  timestamp: string;
}

interface PaymentReceivedPayload {
  debtorId: string;
  debtorName: string;
  paymentAmount: number;
  newDebtBalance: number;
  timestamp: string;
}
```

### Frontend Components

#### Routing Structure (React Router v6)

```
/                   → Landing Page
/onboard/:token     → Onboarding Wizard
/dashboard          → Debtor Dashboard
/wallet             → Wallet Screen
/agency             → Agency Dashboard
/demo               → Demo Panel
```

#### Key UI Components

| Component | Location | Language | Description |
|-----------|----------|----------|-------------|
| `DebtGauge` | `/frontend/src/components/DebtGauge.tsx` | Filipino | Circular animated progress showing debt paid off |
| `SplitVisualizer` | `/frontend/src/components/SplitVisualizer.tsx` | Filipino | Shows debt/debtor share breakdown per transaction |
| `GigCard` | `/frontend/src/components/GigCard.tsx` | Filipino | Gig listing with match score and reasoning |
| `OnboardingWizard` | `/frontend/src/pages/Onboarding.tsx` | Filipino | 3-step registration flow |
| `WalletScreen` | `/frontend/src/pages/Wallet.tsx` | Filipino | Balance display, transaction timeline, withdrawal |
| `AgencyDashboard` | `/frontend/src/pages/Agency.tsx` | English | Portfolio overview, earnings log, account list |
| `DemoPanel` | `/frontend/src/pages/Demo.tsx` | English | Simulation controls with split-screen view |

### REST API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/sms/inbound` | Webhook for inbound SMS from Semaphore |
| POST | `/api/onboarding/start` | Begin onboarding (validate token) |
| PUT | `/api/onboarding/step/:step` | Save onboarding step data |
| POST | `/api/onboarding/complete` | Finalize profile + create VA |
| GET | `/api/debtors/:id/dashboard` | Dashboard data (balance, metrics) |
| GET | `/api/debtors/:id/gigs` | Matched gig feed |
| POST | `/api/tasks/:id/complete` | Mark task complete → trigger split |
| GET | `/api/wallet/:debtorId` | Wallet balance + transaction history |
| POST | `/api/wallet/:debtorId/withdraw` | Initiate GCash withdrawal |
| PUT | `/api/wallet/:debtorId/split-ratio` | Update split preference |
| GET | `/api/agency/portfolio` | Agency portfolio overview |
| GET | `/api/agency/triggers` | NLP trigger event log |
| GET | `/api/agency/accounts` | Paginated account list |
| GET | `/api/agency/earnings` | Paginated earnings log |
| GET | `/api/agency/earnings/export` | CSV export |
| POST | `/api/demo/simulate-sms` | Simulate SMS trigger |
| POST | `/api/demo/simulate-task` | Simulate task completion |
| POST | `/api/demo/run-full` | Run full demo sequence |

## Data Models

### Drizzle ORM Schema

All monetary values use `numeric(12, 2)` (PostgreSQL `NUMERIC`) to ensure exact 2-decimal precision without floating-point errors.

```typescript
// /backend/src/db/schema.ts
import { pgTable, uuid, varchar, numeric, integer, timestamp, boolean, pgEnum } from 'drizzle-orm/pg-core';

export const debtorStatusEnum = pgEnum('debtor_status', [
  'onboarding', 'active', 'holiday', 'completed', 'inactive'
]);

export const deviceTypeEnum = pgEnum('device_type', [
  'basic_android', 'smartphone', 'laptop'
]);

export const debtors = pgTable('debtors', {
  id: uuid('id').primaryKey().defaultRandom(),
  phoneNumber: varchar('phone_number', { length: 20 }).notNull().unique(),
  skills: varchar('skills', { length: 50 }).array().notNull(),
  hoursPerDay: integer('hours_per_day').notNull(),
  deviceType: deviceTypeEnum('device_type').notNull(),
  province: varchar('province', { length: 100 }).notNull(),
  debtAmount: numeric('debt_amount', { precision: 12, scale: 2 }).notNull(),
  currentBalance: numeric('current_balance', { precision: 12, scale: 2 }).notNull(),
  creditorName: varchar('creditor_name', { length: 255 }),
  splitRatio: numeric('split_ratio', { precision: 3, scale: 2 }).notNull().default('0.70'),
  withdrawableBalance: numeric('withdrawable_balance', { precision: 12, scale: 2 }).notNull().default('0.00'),
  status: debtorStatusEnum('status').notNull().default('onboarding'),
  xenditVaId: varchar('xendit_va_id', { length: 100 }),
  gcashLinked: boolean('gcash_linked').notNull().default(false),
  onboardingStep: integer('onboarding_step').default(0),
  lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const agencies = pgTable('agencies', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 255 }).notNull(),
  xenditAccountId: varchar('xendit_account_id', { length: 100 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const splitTransactions = pgTable('split_transactions', {
  id: uuid('id').primaryKey().defaultRandom(),
  debtorId: uuid('debtor_id').notNull().references(() => debtors.id),
  agencyId: uuid('agency_id').notNull().references(() => agencies.id),
  grossAmount: numeric('gross_amount', { precision: 12, scale: 2 }).notNull(),
  debtShare: numeric('debt_share', { precision: 12, scale: 2 }).notNull(),
  debtorShare: numeric('debtor_share', { precision: 12, scale: 2 }).notNull(),
  splitRatio: numeric('split_ratio', { precision: 3, scale: 2 }).notNull(),
  debtBalanceBefore: numeric('debt_balance_before', { precision: 12, scale: 2 }).notNull(),
  debtBalanceAfter: numeric('debt_balance_after', { precision: 12, scale: 2 }).notNull(),
  disbursementId: varchar('disbursement_id', { length: 100 }),
  disbursementStatus: varchar('disbursement_status', { length: 20 }).notNull().default('pending'),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).notNull().defaultNow(),
});

export const gigs = pgTable('gigs', {
  id: uuid('id').primaryKey().defaultRandom(),
  title: varchar('title', { length: 255 }).notNull(),
  description: varchar('description', { length: 1000 }).notNull(),
  requiredSkills: varchar('required_skills', { length: 50 }).array().notNull(),
  requiredDevice: deviceTypeEnum('required_device'),
  province: varchar('province', { length: 100 }),
  payAmount: numeric('pay_amount', { precision: 12, scale: 2 }).notNull(),
  status: varchar('status', { length: 20 }).notNull().default('active'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const collectionHolidays = pgTable('collection_holidays', {
  id: uuid('id').primaryKey().defaultRandom(),
  debtorId: uuid('debtor_id').notNull().references(() => debtors.id).unique(),
  activatedAt: timestamp('activated_at', { withTimezone: true }).notNull(),
  lastActivityAt: timestamp('last_activity_at', { withTimezone: true }).notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  isActive: boolean('is_active').notNull().default(true),
  expiredByInactivity: boolean('expired_by_inactivity').notNull().default(false),
});

export const smsTriggers = pgTable('sms_triggers', {
  id: uuid('id').primaryKey().defaultRandom(),
  phoneNumber: varchar('phone_number', { length: 20 }).notNull(),
  message: varchar('message', { length: 500 }).notNull(),
  confidence: numeric('confidence', { precision: 5, scale: 2 }).notNull(),
  isTriggered: boolean('is_triggered').notNull().default(false),
  debtorId: uuid('debtor_id').references(() => debtors.id),
  status: varchar('status', { length: 20 }).notNull().default('pending'),
  retryCount: integer('retry_count').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const walletTransactions = pgTable('wallet_transactions', {
  id: uuid('id').primaryKey().defaultRandom(),
  debtorId: uuid('debtor_id').notNull().references(() => debtors.id),
  type: varchar('type', { length: 20 }).notNull(), // 'earning', 'withdrawal', 'split'
  amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
  debtPortion: numeric('debt_portion', { precision: 12, scale: 2 }),
  debtorPortion: numeric('debtor_portion', { precision: 12, scale: 2 }),
  reference: varchar('reference', { length: 100 }),
  status: varchar('status', { length: 20 }).notNull().default('completed'),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).notNull().defaultNow(),
});
```

### Key Data Invariants

- `debtors.current_balance >= 0` (enforced by Split Engine + DB constraint)
- `debtors.withdrawable_balance >= 0`
- `split_transactions.debt_share + split_transactions.debtor_share = split_transactions.gross_amount`
- `split_transactions.split_ratio` between 0.50 and 0.90
- `debtors.split_ratio` between 0.50 and 0.90
- Monetary fields stored as `NUMERIC(12,2)` — never floating point

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: NLP Confidence Score Range

*For any* inbound SMS message processed by the NLP Classifier, the returned confidence score SHALL be a number between 0 and 100 inclusive.

**Validates: Requirements 1.1, 1.2**

### Property 2: Hardship Trigger Threshold Decision

*For any* NLP classification result with a confidence score, the system SHALL mark it as a valid onboarding trigger if and only if the confidence score is greater than or equal to 70, and SHALL route it to the manual review queue if and only if the confidence score is below 70.

**Validates: Requirements 1.3, 1.5**

### Property 3: Exponential Backoff Calculation

*For any* retry attempt number N (starting at 1) with a given base interval B and cap C, the computed backoff delay SHALL equal min(B * 2^(N-1), C), and the total retry count SHALL never exceed the configured maximum.

**Validates: Requirements 1.6, 6.5**

### Property 4: Duplicate Trigger Deduplication

*For any* debtor who already has a pending or active onboarding trigger, receiving an additional hardship SMS with confidence >= 70 SHALL NOT create a new trigger record or send an additional onboarding link.

**Validates: Requirements 1.8**

### Property 5: Debt Amount Validation

*For any* numeric input submitted as a debt amount in the onboarding wizard, the system SHALL accept it if and only if it is a positive number between 1,000 and 10,000,000 inclusive.

**Validates: Requirements 2.7**

### Property 6: Gig Match Output Invariants

*For any* gig match result produced by the Gig Matcher, the match score SHALL be between 0 and 100 inclusive, the reasoning string SHALL be at most 150 characters in length, and the sum of all scoring factor weights SHALL equal 100%.

**Validates: Requirements 3.1, 3.2, 3.4**

### Property 7: Gig Feed Ordering and Limit

*For any* debtor's gig feed result set, the list SHALL contain at most 10 gigs, all gigs SHALL have a score greater than 0, and the list SHALL be sorted in descending order by match score.

**Validates: Requirements 3.3**

### Property 8: Profile Completeness Gates Gig Feed

*For any* debtor profile, the gig feed SHALL be blocked (returning an incomplete-profile error) if and only if any of the required matching fields (skills, device_type, province) is missing or empty.

**Validates: Requirements 3.7**

### Property 9: Escrow-First Flow Invariant

*For any* earning event in the system, a corresponding escrow deposit record SHALL exist with a timestamp strictly before or equal to any split transaction or withdrawal transaction referencing those funds. No funds SHALL reach the debtor's withdrawable balance or personal account without first being recorded in the escrow wallet.

**Validates: Requirements 4.2, 4.3, 4.5**

### Property 10: Split Arithmetic Invariant

*For any* split operation with a gross amount G and split ratio R (where 0.50 ≤ R ≤ 0.90), the debt_share SHALL equal G × R rounded to 2 decimal places, the debtor_share SHALL equal G − debt_share, and debt_share + debtor_share SHALL exactly equal G.

**Validates: Requirements 5.1, 5.2**

### Property 11: Split Ordering — Debtor Share After Debt Share Secured

*For any* split transaction, the debtor_share SHALL be added to the withdrawable balance only after the debt_share has been successfully held in escrow or disbursed. The withdrawable balance update timestamp SHALL never precede the escrow hold timestamp.

**Validates: Requirements 5.4**

### Property 12: Debt Balance Non-Negative with Final Payment Cap

*For any* split operation where the calculated debt_share exceeds the remaining debt balance, the actual debt_share SHALL be capped at the remaining debt balance, the surplus (original debt_share − actual debt_share) SHALL be added to the debtor's withdrawable balance, and the resulting debt balance SHALL be exactly zero. For all split operations, the resulting debt balance SHALL never be less than zero.

**Validates: Requirements 5.6, 5.8**

### Property 13: Small Amount Accumulation

*For any* earning deposit where the computed debt_share is below the minimum Xendit disbursement threshold, the debt_share SHALL be accumulated in escrow without triggering a disbursement, and disbursement SHALL only be triggered when the accumulated amount meets or exceeds the threshold.

**Validates: Requirements 5.11**

### Property 14: Collection Holiday Lifecycle — One-Time Activation

*For any* debtor, the Collection Holiday SHALL be activated at most once in the account's lifetime. If a debtor has a record of a previously activated (and subsequently expired) Collection Holiday, any attempt to activate a second holiday SHALL be rejected.

**Validates: Requirements 7.1, 7.9**

### Property 15: Collection Holiday Blocks All Collection Actions

*For any* debtor with an active Collection Holiday, all agency-initiated collection actions (messages, calls, payment demands, escalation notices) SHALL be blocked and the action SHALL be rejected with a notification indicating the holiday is active.

**Validates: Requirements 7.2, 7.5**

### Property 16: Collection Holiday Expiry After 30 Days Inactivity

*For any* active Collection Holiday where the elapsed time since the last activity (last gig completion or activation date, whichever is later) exceeds 30 days, the holiday SHALL be expired and the agency SHALL be notified.

**Validates: Requirements 7.6**

### Property 17: Collection Holiday Timer Reset on Activity

*For any* gig completion by a debtor with an active Collection Holiday, the holiday's expiry date SHALL be reset to 30 days from the date of that gig completion.

**Validates: Requirements 7.7**

### Property 18: Payoff Estimate Calculation

*For any* debtor with earning history in the last 30 days, the payoff estimate SHALL equal the remaining debt balance divided by (average daily earning rate × split ratio), expressed in months and days. If there is no earning history in the last 30 days, the estimate SHALL not be calculated.

**Validates: Requirements 8.4, 8.5**

### Property 19: Minimum Withdrawal Enforcement

*For any* withdrawal request, the system SHALL reject the request if the requested amount is less than ₱100.00, and SHALL process it if the amount is greater than or equal to ₱100.00 (subject to sufficient balance).

**Validates: Requirements 9.3**

### Property 20: Overdraw Protection

*For any* withdrawal request where the requested amount exceeds the available withdrawable balance, the system SHALL reject the request without modifying the withdrawable balance or creating any disbursement.

**Validates: Requirements 9.4**

### Property 21: Split Ratio Change Temporal Isolation

*For any* split ratio change by a debtor, the new ratio SHALL apply only to earnings deposited after the change timestamp. The existing withdrawable balance and all previously recorded split transactions SHALL remain unchanged.

**Validates: Requirements 9.7**

### Property 22: Serialization Round-Trip — Split Transactions

*For any* valid split transaction record, serializing to the database and then parsing the stored record back SHALL produce an object where all numeric fields (gross_amount, debt_share, debtor_share, split_ratio) match to exactly 2 decimal places, all string fields match exactly, and all timestamp fields match to millisecond precision.

**Validates: Requirements 14.4**

### Property 23: Serialization Round-Trip — Debtor Profiles

*For any* valid debtor profile record, serializing to the database and then parsing the stored record back SHALL produce an object where all numeric fields match to exactly 2 decimal places, all string fields match exactly, and all date fields match to millisecond precision.

**Validates: Requirements 14.5**

## Error Handling

### Retry Strategy Pattern

All external service interactions follow a consistent retry pattern:

| Service | Max Retries | Base Interval | Cap | Action on Exhaustion |
|---------|-------------|---------------|-----|---------------------|
| Semaphore SMS | 3 | 5 seconds | 60 seconds | Log to manual review queue |
| Xendit VA Creation | 3 | 5 seconds | 60 seconds | Notify agency |
| Xendit Disbursement | 3 | 30 seconds | 240 seconds | Hold in escrow, flag for review |
| Socket.io Reconnect | 5 | 1 second | 30 seconds | Show error indicator + manual retry |
| Database Write | 3 | 1 second | N/A (fixed) | Return error response |

### Error Classification

```typescript
enum ErrorSeverity {
  LOW = 'low',         // UI display issues, non-critical
  MEDIUM = 'medium',   // Degraded functionality, retry possible
  HIGH = 'high',       // Financial operation failure, requires intervention
  CRITICAL = 'critical' // Data integrity at risk
}

interface PlatformError {
  code: string;
  severity: ErrorSeverity;
  message: string;         // English (internal)
  userMessage?: string;    // Filipino (debtor-facing)
  retryable: boolean;
  context: Record<string, unknown>;
}
```

### Financial Error Handling

- **Split Engine failures**: If any step of the split fails mid-operation, the entire transaction is rolled back using a PostgreSQL transaction. No partial splits are allowed.
- **Disbursement failures**: Funds remain in escrow (safe state). Agency is notified. Manual resolution available.
- **Withdrawal failures**: Funds remain in withdrawable balance (safe state). Debtor can retry.
- **Double-spend prevention**: Unique transaction IDs (idempotency keys) prevent processing the same earning twice.

### Graceful Degradation

| Failure | User Impact | Fallback |
|---------|------------|----------|
| Claude API down | No new gig scoring | Show cached scores from last successful run |
| Xendit API down | No disbursements/withdrawals | Accumulate in escrow, queue operations |
| Semaphore API down | No SMS delivery | Queue messages, retry when service recovers |
| Socket.io disconnect | No real-time updates | Show stale data with "updating..." indicator |
| Database connection lost | Read operations still cached | Queue writes, retry with backoff |

## Testing Strategy

### Property-Based Testing (PBT)

**Library**: [fast-check](https://github.com/dubzzz/fast-check) for TypeScript/JavaScript

PBT is highly applicable to this project due to:
- Pure financial calculations (split engine arithmetic)
- Data serialization round-trips (Drizzle ORM ↔ typed objects)
- Input validation with well-defined ranges
- State machine logic (collection holiday lifecycle)
- Sorting/filtering invariants (gig feed)

**Configuration**:
- Minimum 100 iterations per property test
- Each property test tagged: `// Feature: trabahobayad-mvp, Property {N}: {title}`
- Run via: `vitest --run` (no watch mode)

**Property Test Mapping**:

| Property | Test File | Key Generators |
|----------|-----------|----------------|
| P1: NLP Score Range | `split-engine.property.test.ts` | Arbitrary strings |
| P2: Threshold Decision | `nlp-classifier.property.test.ts` | Integer 0-100 |
| P3: Backoff Calculation | `retry.property.test.ts` | Integer 1-5, base/cap params |
| P4: Deduplication | `trigger.property.test.ts` | Phone numbers, debtor states |
| P5: Debt Validation | `onboarding.property.test.ts` | Floats including edge values |
| P6-8: Gig Match | `gig-matcher.property.test.ts` | Debtor profiles, gig lists |
| P9-13: Split Engine | `split-engine.property.test.ts` | Amounts 0.01-999999.99, ratios 0.50-0.90 |
| P14-17: Holiday | `collection-holiday.property.test.ts` | Dates, debtor states |
| P18: Payoff Estimate | `dashboard.property.test.ts` | Earning histories, balances |
| P19-20: Withdrawal | `wallet.property.test.ts` | Amounts, balances |
| P21: Ratio Change | `wallet.property.test.ts` | Ratios, transaction sequences |
| P22-23: Round-Trip | `serialization.property.test.ts` | Full debtor/transaction objects |

### Unit Testing

**Framework**: Vitest

Unit tests cover specific examples and edge cases not handled by property tests:
- UI component rendering (React Testing Library)
- API endpoint response formats
- Socket.io event emission
- Error message content (Filipino language)
- Demo panel simulation sequence
- CSV export format

### Integration Testing

**Scope**: External service interactions with mocked/sandbox APIs

- Xendit sandbox: VA creation, disbursement flow
- Semaphore: SMS send/receive webhook
- Claude API: NLP classification, gig scoring
- Neon PostgreSQL: Connection pooling, transaction isolation
- Socket.io: Connection/disconnection/reconnection flows

### End-to-End Testing

**Tool**: Playwright (for hackathon demo verification)

- Full debtor journey: SMS → onboard → gig → earn → split → dashboard
- Demo panel "Run Full Demo" sequence
- Mobile viewport (375px) responsiveness check
- Agency dashboard real-time updates

