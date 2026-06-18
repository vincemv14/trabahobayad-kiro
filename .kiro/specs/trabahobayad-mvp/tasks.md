# Implementation Plan: TrabahoBayad MVP

## Overview

This plan implements the TrabahoBayad MVP — an AI-powered debt rehabilitation platform for the Philippine market. The implementation follows an incremental approach: project scaffolding → database schema → core backend services → frontend pages → real-time integration → demo panel. Each task builds on previous steps, ensuring no orphaned code. TypeScript is used throughout (React + Vite frontend, Node.js + Express backend).

## Tasks

- [x] 1. Project scaffolding and shared configuration
  - [x] 1.1 Initialize backend project with Express, TypeScript, and dependencies
    - Create `/backend` directory with `package.json`, `tsconfig.json`
    - Install dependencies: express, drizzle-orm, @neondatabase/serverless, socket.io, @anthropic-ai/sdk, cors, dotenv, uuid, zod
    - Install dev dependencies: vitest, fast-check, typescript, tsx, @types/express, @types/cors
    - Create entry point `/backend/src/index.ts` with Express + Socket.io server setup
    - Create `.env.example` with placeholders for DATABASE_URL, ANTHROPIC_API_KEY, XENDIT_SECRET_KEY, SEMAPHORE_API_KEY
    - _Requirements: 14.1, 14.6_

  - [x] 1.2 Initialize frontend project with React, Vite, Tailwind CSS, and dependencies
    - Create `/frontend` using Vite React-TS template
    - Install dependencies: react-router-dom, socket.io-client, lucide-react, recharts, tailwindcss, @tailwindcss/vite
    - Configure Tailwind with brand colors (Blue #1B4F8A, Amber #E8A020, Green #1D9E75, Background #F8FAFC)
    - Add Inter font via Google Fonts in `index.html`
    - Set up React Router v6 with route structure: /, /onboard/:token, /dashboard, /wallet, /agency, /demo
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7_

  - [x] 1.3 Define shared types and constants
    - Create `/backend/src/types/index.ts` with all interfaces from design (SmsDeliveryResult, HardshipClassification, GigMatch, SplitResult, etc.)
    - Create `/backend/src/constants.ts` with business rule constants (MIN_DEBT, MAX_DEBT, DEFAULT_SPLIT_RATIO, MIN_WITHDRAWAL, RETRY_CONFIG)
    - Create `/frontend/src/types/index.ts` with frontend-specific types (API response shapes, Socket event payloads)
    - _Requirements: 5.1, 9.3, 2.7_

- [x] 2. Database schema and data layer
  - [x] 2.1 Implement Drizzle ORM schema and database connection
    - Create `/backend/src/db/schema.ts` with all tables: debtors, agencies, splitTransactions, gigs, collectionHolidays, smsTriggers, walletTransactions
    - Create `/backend/src/db/index.ts` with Neon PostgreSQL connection using drizzle-orm/neon-serverless
    - Create `drizzle.config.ts` for migrations
    - Add CHECK constraints: debt_amount >= 0, split_ratio between 0.50 and 0.90, withdrawable_balance >= 0
    - All monetary fields use `numeric(12, 2)`
    - _Requirements: 14.1, 14.2, 14.3, 14.7_

  - [x] 2.2 Create seed data for demo profiles
    - Create `/backend/src/db/seed.ts` with demo debtors: Maria (BPO, ₱45,000), Ronnie (delivery, ₱28,000), Ana (creative, ₱62,000), Ben (basic, ₱15,000)
    - Seed sample gigs (10+ gigs across skill categories)
    - Seed one agency record
    - _Requirements: 11.1_

  - [x]* 2.3 Write property tests for data serialization round-trips
    - **Property 22: Serialization Round-Trip — Split Transactions**
    - **Property 23: Serialization Round-Trip — Debtor Profiles**
    - Use fast-check to generate valid split transaction and debtor profile objects
    - Verify all numeric fields match to 2 decimal places after serialize → parse
    - Test file: `/backend/src/tests/serialization.property.test.ts`
    - **Validates: Requirements 14.4, 14.5**

- [x] 3. Core backend services — NLP and SMS
  - [x] 3.1 Implement retry utility with exponential backoff
    - Create `/backend/src/utils/retry.ts` with generic retry function
    - Parameters: maxRetries, baseInterval, cap
    - Formula: delay = min(base * 2^(attempt-1), cap)
    - Return attempt count and result/error
    - _Requirements: 1.6, 6.5_

  - [x]* 3.2 Write property test for exponential backoff calculation
    - **Property 3: Exponential Backoff Calculation**
    - Use fast-check to generate retry attempt numbers (1-5), base intervals, and caps
    - Verify delay = min(B * 2^(N-1), C) for all inputs
    - Test file: `/backend/src/tests/retry.property.test.ts`
    - **Validates: Requirements 1.6, 6.5**

  - [x] 3.3 Implement NLP Classifier service
    - Create `/backend/src/services/nlp.service.ts`
    - Call Claude API with structured prompt for hardship phrase detection
    - Include Filipino/English hardship phrase examples in prompt
    - Return confidence score (0-100), detected phrases, isHardship boolean
    - Clamp confidence output to 0-100 range
    - _Requirements: 1.1, 1.2_

  - [x]* 3.4 Write property tests for NLP confidence score
    - **Property 1: NLP Confidence Score Range**
    - **Property 2: Hardship Trigger Threshold Decision**
    - Verify confidence always 0-100 inclusive
    - Verify trigger decision: score >= 70 → trigger, score < 70 → manual review
    - Test file: `/backend/src/tests/nlp-classifier.property.test.ts`
    - **Validates: Requirements 1.1, 1.2, 1.3, 1.5**

  - [x] 3.5 Implement SMS Handler service
    - Create `/backend/src/services/sms.service.ts`
    - Implement handleInbound: receives webhook payload, routes to NLP classifier
    - Implement sendSms with retry logic (3 attempts, 5s base, 60s cap)
    - Implement sendOnboardingLink (Filipino message template)
    - Implement sendPaymentConfirmation (Filipino message template)
    - _Requirements: 1.4, 1.6, 1.7, 6.4_

  - [x] 3.6 Implement SMS trigger deduplication and routing
    - Create `/backend/src/services/trigger.service.ts`
    - Check for existing pending/active triggers for same phone number
    - If confidence >= 70 and no existing trigger: create trigger record, send onboarding link
    - If confidence < 70: log to manual review queue
    - If duplicate: discard without sending
    - _Requirements: 1.3, 1.5, 1.7, 1.8_

  - [x]* 3.7 Write property test for trigger deduplication
    - **Property 4: Duplicate Trigger Deduplication**
    - Generate sequences of SMS events for same phone number
    - Verify only one trigger/link created per debtor regardless of message count
    - Test file: `/backend/src/tests/trigger.property.test.ts`
    - **Validates: Requirements 1.8**

- [x] 4. Checkpoint — Core services foundation
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Core backend services — Split Engine and Escrow
  - [x] 5.1 Implement Escrow Wallet service
    - Create `/backend/src/services/escrow.service.ts`
    - Implement createVirtualAccount via Xendit API (with retry)
    - Implement deposit: record escrow transaction before any split
    - Implement holdForDisbursement: hold debt_share in escrow
    - Implement disburseToAgency: Xendit disbursement with retry (30s base, 240s cap, 3 attempts)
    - Implement releaseToWithdrawable: move debtor_share to withdrawable balance
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_

  - [x] 5.2 Implement Split Engine service
    - Create `/backend/src/services/split-engine.service.ts`
    - Calculate debt_share = gross * split_ratio (rounded to 2 decimals)
    - Calculate debtor_share = gross - debt_share
    - Handle final payment: if remaining_debt <= debt_share, cap debt_share at remaining_debt, surplus → withdrawable
    - Handle small amounts: if debt_share < Xendit minimum, accumulate in escrow
    - Wrap entire operation in PostgreSQL transaction (rollback on any failure)
    - Emit Socket.io events on completion
    - Validate request origin (backend-only enforcement)
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9, 5.10, 5.11_

  - [x]* 5.3 Write property tests for Split Engine arithmetic
    - **Property 10: Split Arithmetic Invariant**
    - **Property 11: Split Ordering — Debtor Share After Debt Share Secured**
    - **Property 12: Debt Balance Non-Negative with Final Payment Cap**
    - **Property 13: Small Amount Accumulation**
    - Generate amounts (0.01–999999.99), ratios (0.50–0.90), debt balances
    - Verify: debt_share + debtor_share === gross_amount for all inputs
    - Verify: debt balance never goes below 0
    - Verify: final payment correctly caps debt_share
    - Test file: `/backend/src/tests/split-engine.property.test.ts`
    - **Validates: Requirements 5.1, 5.2, 5.4, 5.6, 5.8, 5.11**

  - [x]* 5.4 Write property test for Escrow-First Flow Invariant
    - **Property 9: Escrow-First Flow Invariant**
    - Generate earning event sequences
    - Verify escrow deposit always precedes split transaction and withdrawal
    - Test file: `/backend/src/tests/split-engine.property.test.ts`
    - **Validates: Requirements 4.2, 4.3, 4.5**

- [x] 6. Core backend services — Gig Matcher and Collection Holiday
  - [x] 6.1 Implement Gig Matcher service
    - Create `/backend/src/services/gig-matcher.service.ts`
    - Call Claude API with debtor profile and gig list
    - Scoring weights: skills_match (40%) + device_compatibility (25%) + province_proximity (20%) + tier_level (15%)
    - Return top 10 gigs with score > 0, sorted descending
    - Include Filipino reasoning (max 150 chars) per gig
    - Implement rescoreAll for batch re-scoring when new gigs added
    - Block feed if profile incomplete (missing skills, device_type, or province)
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7_

  - [x]* 6.2 Write property tests for Gig Matcher
    - **Property 6: Gig Match Output Invariants**
    - **Property 7: Gig Feed Ordering and Limit**
    - **Property 8: Profile Completeness Gates Gig Feed**
    - Generate debtor profiles (with/without complete fields) and gig lists
    - Verify: scores 0-100, reasoning ≤ 150 chars, weights sum to 100%
    - Verify: max 10 results, all scores > 0, sorted descending
    - Verify: incomplete profile → error response
    - Test file: `/backend/src/tests/gig-matcher.property.test.ts`
    - **Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.7**

  - [x] 6.3 Implement Collection Holiday service
    - Create `/backend/src/services/collection-holiday.service.ts`
    - Implement activate: one-time only, on first task completion
    - Implement isActive: check if debtor has active holiday
    - Implement resetTimer: extend expiry 30 days from latest gig completion
    - Implement expireInactive: cron-compatible function to expire stale holidays
    - Implement canCollect: block collection actions if holiday active
    - Reject second activation if previously activated and expired
    - _Requirements: 7.1, 7.2, 7.5, 7.6, 7.7, 7.9_

  - [x]* 6.4 Write property tests for Collection Holiday lifecycle
    - **Property 14: Collection Holiday Lifecycle — One-Time Activation**
    - **Property 15: Collection Holiday Blocks All Collection Actions**
    - **Property 16: Collection Holiday Expiry After 30 Days Inactivity**
    - **Property 17: Collection Holiday Timer Reset on Activity**
    - Generate debtor states (new, active-holiday, expired-holiday) and event sequences
    - Verify: at most one activation per debtor lifetime
    - Verify: active holiday blocks all collection actions
    - Verify: 30-day inactivity → expiry
    - Verify: gig completion resets timer to 30 days from completion date
    - Test file: `/backend/src/tests/collection-holiday.property.test.ts`
    - **Validates: Requirements 7.1, 7.2, 7.5, 7.6, 7.7, 7.9**

- [x] 7. Backend API routes and Socket.io
  - [x] 7.1 Implement SMS and onboarding API routes
    - Create `/backend/src/routes/sms.routes.ts` — POST /api/sms/inbound (Semaphore webhook)
    - Create `/backend/src/routes/onboarding.routes.ts` — POST /api/onboarding/start, PUT /api/onboarding/step/:step, POST /api/onboarding/complete
    - Validate onboarding inputs with Zod: skills (1-12 tags), hours (1-8), device type enum, province string, debt (1000-10000000)
    - On complete: create debtor profile, create Xendit VA, return debtor ID
    - Support resumption: save progress per step, allow resume by phone number
    - _Requirements: 1.4, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8_

  - [x]* 7.2 Write property test for debt amount validation
    - **Property 5: Debt Amount Validation**
    - Generate numeric inputs (including edge values: 999, 1000, 10000000, 10000001, negatives, 0)
    - Verify: accepted if and only if positive number between 1,000 and 10,000,000
    - Test file: `/backend/src/tests/onboarding.property.test.ts`
    - **Validates: Requirements 2.7**

  - [x] 7.3 Implement debtor dashboard and gig API routes
    - Create `/backend/src/routes/debtor.routes.ts` — GET /api/debtors/:id/dashboard, GET /api/debtors/:id/gigs
    - Dashboard response: current balance, original debt, percentage paid, monthly metrics (earned, paid, withdrawn), payoff estimate
    - Gig feed: return matched gigs from gig-matcher service
    - _Requirements: 8.1, 8.3, 8.4, 8.5, 3.3_

  - [x]* 7.4 Write property test for payoff estimate calculation
    - **Property 18: Payoff Estimate Calculation**
    - Generate earning histories (varying amounts/dates) and debt balances
    - Verify: estimate = remaining_debt / (avg_daily_earning * split_ratio)
    - Verify: no estimate when no earnings in last 30 days
    - Test file: `/backend/src/tests/dashboard.property.test.ts`
    - **Validates: Requirements 8.4, 8.5**

  - [x] 7.5 Implement wallet and task API routes
    - Create `/backend/src/routes/wallet.routes.ts` — GET /api/wallet/:debtorId, POST /api/wallet/:debtorId/withdraw, PUT /api/wallet/:debtorId/split-ratio
    - Create `/backend/src/routes/task.routes.ts` — POST /api/tasks/:id/complete
    - Wallet: return balance, transaction history (paginated, 20 per page)
    - Withdrawal: validate min ₱100, check sufficient balance, execute Xendit disbursement
    - Split ratio update: validate 0.50-0.90, apply to future earnings only
    - Task complete: trigger split engine → collection holiday check → socket events
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 9.8_

  - [x]* 7.6 Write property tests for wallet operations
    - **Property 19: Minimum Withdrawal Enforcement**
    - **Property 20: Overdraw Protection**
    - **Property 21: Split Ratio Change Temporal Isolation**
    - Generate withdrawal amounts and balances
    - Verify: reject if amount < 100, reject if amount > balance
    - Verify: ratio change doesn't affect existing balance or past transactions
    - Test file: `/backend/src/tests/wallet.property.test.ts`
    - **Validates: Requirements 9.3, 9.4, 9.7**

  - [x] 7.7 Implement agency API routes
    - Create `/backend/src/routes/agency.routes.ts` — GET /api/agency/portfolio, GET /api/agency/triggers, GET /api/agency/accounts, GET /api/agency/earnings, GET /api/agency/earnings/export
    - Portfolio: total accounts, total recovered, average recovery rate
    - Triggers: last 50 NLP events with confidence (0.00-1.00) and timestamp
    - Accounts: paginated (25/page) with status badges
    - Earnings: paginated (25/page) with split details
    - Export: CSV with columns: date, debtor name, gross, debt_share, debtor_share
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 10.9_

  - [x] 7.8 Implement Socket.io server and event emitters
    - Create `/backend/src/services/socket.service.ts`
    - Room-based connections: debtor:{id}, agency:{id}
    - Emit "balance_update" on split completion (within 2 seconds)
    - Emit "payment_received" to agency on split completion
    - Emit "holiday_update" on collection holiday state changes
    - _Requirements: 6.1, 6.2, 6.3, 10.5_

  - [x] 7.9 Implement demo simulation API routes
    - Create `/backend/src/routes/demo.routes.ts` — POST /api/demo/simulate-sms, POST /api/demo/simulate-task, POST /api/demo/run-full
    - simulate-sms: send simulated message through NLP pipeline, return classification
    - simulate-task: trigger split engine for selected demo debtor with configurable amount (₱100-₱10,000)
    - run-full: orchestrate full sequence with 2-4 second pauses between steps
    - _Requirements: 11.2, 11.3, 11.5, 11.6, 11.7_

- [x] 8. Checkpoint — Backend complete
  - Ensure all tests pass, ask the user if questions arise.

- [x] 9. Frontend — Landing page and onboarding
  - [x] 9.1 Implement Landing Page
    - Create `/frontend/src/pages/Landing.tsx`
    - Display "Earn. Split. Clear." tagline (≥24px, above fold at 375px)
    - 3-step flow diagram with directional indicators
    - "Try Demo" CTA button navigating to /demo
    - TrabahoBayad brand name and logo above fold
    - Mobile-first layout: no horizontal scroll at 375px, 44×44px touch targets
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5, 13.6_

  - [x] 9.2 Implement Onboarding Wizard page
    - Create `/frontend/src/pages/Onboarding.tsx`
    - Step 1: Multi-select skill tags in Filipino (1-12 selections required)
    - Step 2: Hours/day (1-8), device type radio (basic_android/smartphone/laptop), province select
    - Step 3: Debt amount input (₱1,000–₱10,000,000 with comma formatting), optional creditor name (max 255 chars), split preference (70/30 or 80/20)
    - Client-side validation with Filipino error messages
    - Progress indicator showing current step
    - On complete: POST to /api/onboarding/complete, redirect to /dashboard
    - All labels and instructions in Filipino
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8_

- [x] 10. Frontend — Debtor Dashboard and Wallet
  - [x] 10.1 Implement DebtGauge component
    - Create `/frontend/src/components/DebtGauge.tsx`
    - Circular animated progress showing debt paid off percentage
    - Animate from previous to new balance on Socket.io "balance_update" event (800ms transition)
    - Display current balance in ₱ format
    - Filipino labels
    - _Requirements: 8.1, 8.2, 6.2_

  - [x] 10.2 Implement SplitVisualizer component
    - Create `/frontend/src/components/SplitVisualizer.tsx`
    - Visual breakdown of debt_share vs debtor_share per transaction
    - Color-coded bars (Brand Blue for debt portion, Accent Amber for debtor portion)
    - Filipino labels for amounts
    - _Requirements: 9.1_

  - [x] 10.3 Implement GigCard component
    - Create `/frontend/src/components/GigCard.tsx`
    - Display gig title, pay amount (₱), match score (0-100 visual indicator)
    - Show Filipino reasoning text (max 150 chars)
    - 44×44px touch target for action button
    - _Requirements: 3.3, 3.4_

  - [x] 10.4 Implement Debtor Dashboard page
    - Create `/frontend/src/pages/Dashboard.tsx`
    - Integrate DebtGauge component
    - Monthly metrics: total earned, total paid to debt, total withdrawn (₱ format)
    - Payoff estimate display (months and days) or "not yet available" message
    - Quick-action buttons: View Gigs, Withdraw, View Wallet
    - Collection Holiday badge (remaining days in Filipino) when active
    - Prompt to complete first task if holiday not yet activated
    - Socket.io connection with reconnection logic (1s base, 30s cap, 5 attempts)
    - Connection lost indicator with manual retry
    - All content in Filipino, no horizontal scroll at 375px
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8, 8.9, 7.3, 7.4, 7.8, 6.5, 6.6_

  - [x] 10.5 Implement Wallet Screen page
    - Create `/frontend/src/pages/Wallet.tsx`
    - Withdrawable balance display (₱ to 2 decimal places)
    - Transaction timeline: last 20 events with SplitVisualizer, load-more for older
    - Withdrawal form: amount input (min ₱100), GCash transfer button
    - Error handling: insufficient balance, transfer failed (with retry)
    - Split ratio adjustment: 70/30 or 80/20 toggle (applies to future only)
    - Disabled withdrawal with GCash link prompt if not linked
    - All content in Filipino
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 9.8_

- [x] 11. Frontend — Agency Dashboard
  - [x] 11.1 Implement Agency Dashboard page
    - Create `/frontend/src/pages/Agency.tsx`
    - Portfolio overview: total accounts, total recovered (₱), average recovery rate (%)
    - "Walang Trabaho" monitor: last 50 NLP triggers with confidence (0.00-1.00) and timestamp
    - Paginated account list (25/page) with status badges (onboarding, active, holiday, completed, inactive)
    - "Holiday Active" badge on debtor records with active collection holiday
    - Paginated earnings log (25/page): date, debtor name, gross, debt_share, debtor_share
    - CSV export button for earnings log
    - Socket.io integration: real-time earnings log and portfolio metric updates (within 3 seconds)
    - Connection-status indicator with auto-reconnect (≤10 second intervals)
    - Empty state message when zero accounts
    - All content in English
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 10.8, 10.9, 7.4, 7.5_

- [x] 12. Frontend — Demo Panel
  - [x] 12.1 Implement Demo Panel page
    - Create `/frontend/src/pages/Demo.tsx`
    - Display pre-loaded demo profiles: Maria, Ronnie, Ana, Ben with details
    - "Simulate SMS Trigger" button: sends simulated SMS, displays NLP response with confidence (within 2s)
    - "Simulate Task Completion" button: select debtor, configurable amount (₱100-₱10,000), triggers full split
    - Split-screen layout showing debtor view, agency view, and wallet view simultaneously (no scrolling)
    - "Run Full Demo" button: auto-walks SMS → onboard → match → complete → split → dashboard update (2-4s pauses)
    - Summary display on full demo completion: balance before/after, split amounts, wallet entries, status transitions
    - Error handling: pause on failure, highlight failed step, show error reason
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7_

- [x] 13. Integration wiring and real-time connectivity
  - [x] 13.1 Wire Socket.io client to frontend pages
    - Create `/frontend/src/hooks/useSocket.ts` custom hook for Socket.io connection management
    - Implement reconnection with exponential backoff (1s base, 30s cap, 5 attempts max)
    - Connect Debtor Dashboard to "balance_update" and "holiday_update" events
    - Connect Agency Dashboard to "payment_received" events
    - Show connection-lost indicator and manual retry across all real-time pages
    - _Requirements: 6.1, 6.2, 6.3, 6.5, 6.6, 10.5, 10.8_

  - [x] 13.2 Wire API client and data fetching
    - Create `/frontend/src/api/client.ts` with base Axios/fetch configuration pointing to backend
    - Create API hooks or service modules for all endpoints (debtor, wallet, agency, gigs, demo)
    - Handle loading states, error states, and retry for failed requests
    - _Requirements: 8.1, 9.1, 10.1_

  - [x] 13.3 Implement Collection Holiday integration across UI
    - Debtor Dashboard: holiday badge with remaining days (Filipino), prompt if not yet activated
    - Agency Dashboard: "Holiday Active" badge, block notification on collection attempt
    - Wire POST /api/tasks/:id/complete → collection holiday activation on first completion
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.8_

- [x] 14. Final checkpoint — Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design document
- Unit tests validate specific examples and edge cases
- All monetary logic runs exclusively on the backend (never trust frontend math)
- Filipino language enforced for all debtor-facing copy; English for agency dashboard
- Mobile-first design: 375px viewport, 44×44px touch targets throughout

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2"] },
    { "id": 1, "tasks": ["1.3", "2.1"] },
    { "id": 2, "tasks": ["2.2", "2.3", "3.1"] },
    { "id": 3, "tasks": ["3.2", "3.3", "3.5"] },
    { "id": 4, "tasks": ["3.4", "3.6", "5.1"] },
    { "id": 5, "tasks": ["3.7", "5.2", "6.1", "6.3"] },
    { "id": 6, "tasks": ["5.3", "5.4", "6.2", "6.4"] },
    { "id": 7, "tasks": ["7.1", "7.3", "7.5", "7.7", "7.8"] },
    { "id": 8, "tasks": ["7.2", "7.4", "7.6", "7.9"] },
    { "id": 9, "tasks": ["9.1", "9.2"] },
    { "id": 10, "tasks": ["10.1", "10.2", "10.3"] },
    { "id": 11, "tasks": ["10.4", "10.5", "11.1"] },
    { "id": 12, "tasks": ["12.1"] },
    { "id": 13, "tasks": ["13.1", "13.2", "13.3"] }
  ]
}
```
