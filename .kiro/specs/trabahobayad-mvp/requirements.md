# Requirements Document

## Introduction

TrabahoBayad is an AI-powered debt rehabilitation and earn-to-pay platform for the Philippine market. The platform transforms the phrase "walang trabaho" (no work) — commonly used by debtors replying to collection messages — into an onboarding trigger. It matches debtors with micro-gig opportunities using AI skill matching, routes earnings through an internal escrow wallet, and automatically splits a percentage to debt repayment before the debtor can withdraw. The tagline: **Earn. Split. Clear.**

The MVP delivers a fully functional, demoable prototype showcasing the complete debtor journey — from SMS trigger → skill intake → gig matching → escrow wallet → auto-split → debt progress dashboard — suitable for a hackathon demonstration.

## Glossary

- **Platform**: The TrabahoBayad web application comprising frontend and backend services
- **SMS_Gateway**: The Semaphore PH API service responsible for sending and receiving SMS messages
- **NLP_Classifier**: The Claude AI-powered module that classifies inbound SMS messages for hardship signals
- **Onboarding_Wizard**: The 3-step registration flow for new debtors entering the platform
- **Gig_Matcher**: The Claude AI-powered module that scores and ranks available gigs against a debtor's profile
- **Escrow_Wallet**: The internal virtual account (Xendit-backed) that holds all debtor earnings before split
- **Split_Engine**: The backend-only module that calculates and executes the debt/debtor earnings split
- **Debt_Gauge**: The circular animated UI component showing real-time debt repayment progress
- **Collection_Holiday**: A 30-day pause on collection actions granted to debtors upon first task completion
- **Agency_Dashboard**: The web interface used by collection agencies to monitor portfolio recovery
- **Debtor_Dashboard**: The mobile-first web interface showing debt progress, gigs, and wallet to the debtor
- **Demo_Panel**: The simulation interface pre-loaded with demo data for hackathon presentation
- **Split_Ratio**: The configurable percentage split between debt repayment and debtor withdrawal (default 70/30)
- **Withdrawable_Balance**: The debtor's share of earnings available for GCash withdrawal after split
- **Xendit_Service**: The Xendit sandbox API integration for virtual accounts and disbursements
- **Socket_Server**: The Socket.io server broadcasting real-time balance and event updates
- **Debtor**: A registered user with outstanding debt participating in the earn-to-pay program
- **Agency**: A collection agency managing a portfolio of debtor accounts

## Requirements

### Requirement 1: SMS Hardship Detection and Trigger

**User Story:** As a collection agency, I want inbound debtor SMS messages containing hardship phrases to automatically trigger onboarding, so that debtors who claim unemployment are routed to earning opportunities instead of further collection pressure.

#### Acceptance Criteria

1. WHEN an inbound SMS containing the phrase "walang trabaho" is received, THE NLP_Classifier SHALL classify the message as a hardship signal with a confidence score between 0 and 100.
2. WHEN an inbound SMS contains semantically similar hardship phrases (e.g., "wala akong trabaho", "unemployed", "walang pera", "di ko kaya magbayad"), THE NLP_Classifier SHALL classify the message as a hardship signal with a confidence score between 0 and 100.
3. WHEN the NLP_Classifier produces a confidence score of 70 or above for a hardship signal, THE Platform SHALL mark the SMS as a valid onboarding trigger.
4. WHEN a valid onboarding trigger is detected, THE SMS_Gateway SHALL send an onboarding link via SMS to the debtor's phone number in Filipino within 30 seconds of the trigger being marked.
5. WHEN the NLP_Classifier produces a confidence score below 70, THE Platform SHALL log the message with its confidence score to a manual review queue without triggering onboarding.
6. IF the SMS_Gateway fails to deliver the onboarding SMS, THEN THE Platform SHALL retry delivery up to 3 times with exponential backoff starting at a 5-second base interval and capping at 60 seconds between retries.
7. IF all 3 delivery retries are exhausted without successful delivery, THEN THE Platform SHALL log the failure to the manual review queue and cease further automatic delivery attempts for that trigger.
8. IF a debtor who already has a pending or active onboarding trigger sends another hardship SMS that scores 70 or above, THEN THE Platform SHALL discard the duplicate trigger without sending an additional onboarding link.

---

### Requirement 2: Debtor Onboarding Wizard

**User Story:** As a debtor, I want a simple 3-step registration process in Filipino, so that I can quickly set up my profile and start earning to pay off my debt.

#### Acceptance Criteria

1. WHEN a debtor opens the onboarding link, THE Onboarding_Wizard SHALL display Step 1 (Skill Selection) with multi-select skill tags in Filipino, requiring the debtor to select between 1 and 12 skill tags before proceeding.
2. WHEN the debtor completes Step 1, THE Onboarding_Wizard SHALL display Step 2 (Availability) requesting hours per day (selectable range: 1 to 8 hours in whole-hour increments), device type (one of: basic_android, smartphone, laptop), and province (selectable from a list of Philippine provinces).
3. WHEN the debtor completes Step 2, THE Onboarding_Wizard SHALL display Step 3 (Debt Information) requesting debt amount (minimum ₱1,000, maximum ₱10,000,000, formatted with commas), creditor name (optional, maximum 255 characters), and split preference selection of 70/30 or 80/20.
4. WHEN the debtor completes all 3 steps, THE Platform SHALL create the debtor profile, create a Xendit virtual account, and redirect the debtor to the Debtor_Dashboard within 5 seconds.
5. IF the debtor abandons the wizard before completion, THEN THE Platform SHALL save progress and allow resumption from the last completed step when the debtor returns via the same phone number.
6. THE Onboarding_Wizard SHALL display all debtor-facing labels, instructions, and buttons in Filipino.
7. THE Onboarding_Wizard SHALL validate that debt amount is a positive number between ₱1,000 and ₱10,000,000 before accepting Step 3 submission.
8. IF profile creation fails after Step 3 submission, THEN THE Platform SHALL display an error message in Filipino and allow the debtor to retry submission without re-entering data.

---

### Requirement 3: AI-Powered Gig Matching

**User Story:** As a debtor, I want to see gig opportunities ranked by how well they match my skills and situation, so that I can choose work I am qualified for and capable of completing.

#### Acceptance Criteria

1. WHEN a debtor views the gig feed, THE Gig_Matcher SHALL score each available gig against the debtor profile with a match score from 0 to 100, where a gig is considered available if it has status "active" and is not already assigned to the debtor.
2. WHEN computing match scores, THE Gig_Matcher SHALL weight the following factors: skills match, device type compatibility, province proximity, and skill tier level, where each factor contributes a defined percentage to the total score summing to 100%.
3. WHEN gig scoring is complete, THE Platform SHALL display up to 10 highest-scoring gigs (minimum score above 0) in the debtor's personalized feed, sorted from highest to lowest match score.
4. WHEN a gig score is computed, THE Gig_Matcher SHALL provide a reasoning explanation in Filipino of no more than 150 characters summarizing the top 2 factors that contributed to the match score.
5. WHEN no gigs score above 30 for a debtor profile, THE Platform SHALL display a message in Filipino explaining that new gigs matching the debtor's skills will be added soon.
6. WHEN new gigs are added to the platform, THE Gig_Matcher SHALL re-score gigs for all active debtors within 5 minutes, where a debtor is considered active if they have logged in within the last 30 days.
7. IF a debtor's profile is missing required matching fields (skills, device type, or province), THEN THE Platform SHALL display a prompt in Filipino directing the debtor to complete their profile before showing the gig feed.

---

### Requirement 4: Escrow Wallet and Virtual Account

**User Story:** As a debtor, I want all my earnings deposited into a secure escrow wallet, so that my debt payments are guaranteed before I receive my share.

#### Acceptance Criteria

1. WHEN a debtor completes onboarding, THE Xendit_Service SHALL create a dedicated virtual account for the debtor's Escrow_Wallet within 10 seconds of profile creation.
2. THE Platform SHALL route all debtor earnings to the Escrow_Wallet before any split calculation occurs.
3. THE Escrow_Wallet SHALL hold funds until the Split_Engine processes the transaction and SHALL NOT allow direct withdrawals bypassing the split.
4. IF the Xendit_Service fails to create a virtual account, THEN THE Platform SHALL retry creation up to 3 times with exponential backoff and notify the agency of the failure after all retries are exhausted.
5. THE Platform SHALL never transfer earnings directly to the debtor's personal GCash account without first routing through the Escrow_Wallet and executing the split.
6. THE Platform SHALL display the Escrow_Wallet balance on the debtor's wallet screen, distinguishing between total balance and Withdrawable_Balance.

---

### Requirement 5: Auto-Split Engine

**User Story:** As a collection agency, I want earnings automatically split between debt repayment and debtor withdrawal, so that recovery happens consistently without manual intervention.

#### Acceptance Criteria

1. WHEN earnings are deposited into the Escrow_Wallet, THE Split_Engine SHALL calculate debt_share as gross earnings multiplied by the Split_Ratio (default 0.70, configurable per debtor between 0.50 and 0.90 inclusive).
2. WHEN earnings are deposited into the Escrow_Wallet, THE Split_Engine SHALL calculate debtor_share as gross earnings minus debt_share.
3. WHEN split calculation is complete, THE Split_Engine SHALL route the debt_share to the agency via Xendit disbursement within 30 seconds of calculation completion.
4. WHEN split calculation is complete, THE Split_Engine SHALL add the debtor_share to the debtor's Withdrawable_Balance only after the debt_share has been successfully held in escrow or disbursed.
5. WHEN the debt_share is disbursed to the agency, THE Platform SHALL reduce the debtor's outstanding debt balance by the debt_share amount.
6. IF the remaining debt balance is less than or equal to the calculated debt_share, THEN THE Split_Engine SHALL set debt_share to the remaining debt balance, allocate the surplus to Withdrawable_Balance, and mark the debt as fully paid when remaining balance reaches zero.
7. THE Split_Engine SHALL execute all split calculations on the backend only and reject split requests originating from the frontend.
8. THE Split_Engine SHALL ensure that the debtor's debt balance never decreases below zero after any split operation.
9. IF the Xendit disbursement to the agency fails, THEN THE Split_Engine SHALL hold the debt_share in escrow and retry disbursement up to 3 times with exponential backoff starting at a 30-second base interval.
10. IF the Xendit disbursement fails after 3 retry attempts, THEN THE Split_Engine SHALL retain the debt_share in escrow, flag the transaction for manual review by the agency, and notify the agency via the dashboard within 5 minutes of the final failure.
11. IF the gross earnings deposit amount would result in a debt_share below the minimum Xendit disbursement threshold, THEN THE Split_Engine SHALL accumulate the debt_share in escrow without disbursing and trigger disbursement only when the accumulated amount meets or exceeds the minimum threshold.

---

### Requirement 6: Real-Time Updates

**User Story:** As a debtor, I want to see my debt balance update in real time when payments are made, so that I feel immediate progress and motivation.

#### Acceptance Criteria

1. WHEN the Split_Engine completes a split operation, THE Socket_Server SHALL emit a "balance_update" event containing the previous balance, new balance, and payment amount to the debtor's connected session within 2 seconds.
2. WHEN the Debtor_Dashboard receives a "balance_update" event, THE Debt_Gauge SHALL animate from the previous balance to the new balance over a duration of 800 milliseconds.
3. WHEN the Split_Engine completes a split operation, THE Socket_Server SHALL emit a "payment_received" event containing the payment amount, debtor identifier, and new debt balance to the agency's connected session within 2 seconds.
4. WHEN a split operation reduces the debt balance, THE SMS_Gateway SHALL send an encouraging SMS in Filipino to the debtor confirming the payment amount and new balance within 30 seconds of split completion.
5. IF the Socket_Server connection is lost, THEN THE Platform SHALL attempt reconnection using exponential backoff starting at 1 second and capping at 30 seconds, for a maximum of 5 attempts, and refresh the balance from the server upon successful reconnection.
6. IF all 5 reconnection attempts fail, THEN THE Platform SHALL display a connection error indicator on the Debtor_Dashboard and provide a manual retry option.

---

### Requirement 7: Collection Holiday

**User Story:** As a debtor, I want a 30-day pause on collection actions when I start earning, so that I can focus on working without harassment.

#### Acceptance Criteria

1. WHEN a debtor completes the first gig task after onboarding (where completion means the task is marked as done and payment is confirmed by the platform), THE Platform SHALL activate a one-time 30-day Collection_Holiday for the debtor's account.
2. WHILE a Collection_Holiday is active, THE Platform SHALL suppress all agency-initiated collection actions (messages, calls, payment demands, and escalation notices) against the debtor's account.
3. WHILE a Collection_Holiday is active, THE Platform SHALL display a badge on all Debtor_Dashboard screens indicating the number of remaining whole days (rounded up) in Filipino.
4. WHILE a Collection_Holiday is active, THE Agency_Dashboard SHALL display a "Holiday Active" status badge on the debtor's account record.
5. IF an agency attempts to initiate a collection action against a debtor with an active Collection_Holiday, THEN THE Platform SHALL block the action and display a notification on the Agency_Dashboard indicating that the debtor's Collection_Holiday is active with the expiry date.
6. WHEN a Collection_Holiday has been active for 30 consecutive days without the debtor completing any gig, THE Platform SHALL expire the Collection_Holiday and notify the agency via an in-app notification on the Agency_Dashboard.
7. WHEN a debtor completes a gig during an active Collection_Holiday, THE Platform SHALL reset the 30-day inactivity timer to 30 days from the date of completion.
8. IF a debtor has completed onboarding but has not yet completed a gig, THEN THE Platform SHALL display a message in Filipino on the Debtor_Dashboard prompting the debtor to complete their first task to activate the Collection Holiday.
9. IF a debtor's Collection_Holiday has already been activated and subsequently expired, THEN THE Platform SHALL NOT allow a second Collection_Holiday activation for the same debtor account.

---

### Requirement 8: Debtor Dashboard

**User Story:** As a debtor, I want a clear visual dashboard showing my debt progress and quick actions, so that I stay motivated and can easily navigate the platform.

#### Acceptance Criteria

1. THE Debtor_Dashboard SHALL display a circular Debt_Gauge showing the current debt balance relative to the original debt amount, where the filled portion represents the percentage of debt already paid off.
2. WHEN a balance_update event is received via Socket.io, THE Debt_Gauge SHALL update its displayed value and complete its transition animation within 500ms.
3. THE Debtor_Dashboard SHALL display progress metrics for the current calendar month including total earned, total paid to debt, and total withdrawn, each displayed as a Philippine Peso amount.
4. THE Debtor_Dashboard SHALL display a payoff estimate in months and days, calculated from the debtor's average earning rate over the last 30 days of activity and current Split_Ratio.
5. IF the debtor has no earning history in the last 30 days, THEN THE Debtor_Dashboard SHALL display a message indicating that a payoff estimate is not yet available instead of showing a calculated date.
6. THE Debtor_Dashboard SHALL provide quick-action buttons for: view gigs, withdraw funds, and view wallet.
7. THE Debtor_Dashboard SHALL render all labels, metrics, and buttons in Filipino.
8. THE Debtor_Dashboard SHALL display all content without horizontal scrolling at 375px viewport width with touch targets of at least 44×44px for all interactive elements.
9. IF the Socket.io connection is lost, THEN THE Debtor_Dashboard SHALL display the last known balance values and show a visible indicator that real-time updates are temporarily unavailable.

---

### Requirement 9: Wallet Screen

**User Story:** As a debtor, I want to see my wallet balance with clear split breakdowns, so that I understand exactly how my earnings are divided and can withdraw my share.

#### Acceptance Criteria

1. THE Platform SHALL display the Withdrawable_Balance in Philippine Peso (₱) formatted to two decimal places, with a visual breakdown showing the split between debt_share and debtor_share for each transaction.
2. THE Platform SHALL display a transaction timeline showing earning events with split visualization (debt portion vs debtor portion), displaying the 20 most recent events with the option to load older entries.
3. WHEN the debtor initiates a withdrawal of at least ₱100.00, THE Platform SHALL transfer the requested amount from Withdrawable_Balance to the debtor's linked GCash account via Xendit disbursement and display the transfer status to the debtor.
4. IF a withdrawal request exceeds the available Withdrawable_Balance, THEN THE Platform SHALL reject the request and display an error message indicating insufficient balance without modifying the Withdrawable_Balance.
5. IF a Xendit disbursement fails during withdrawal, THEN THE Platform SHALL retain the funds in the Withdrawable_Balance, display an error message indicating the transfer failed, and allow the debtor to retry the withdrawal.
6. THE Platform SHALL provide a Split_Ratio adjustment option allowing the debtor to choose between 70/30 (70% to debt, 30% to debtor) and 80/20 (80% to debt, 20% to debtor) splits.
7. WHEN the debtor changes the Split_Ratio, THE Platform SHALL apply the new ratio to future earnings only and preserve the existing Withdrawable_Balance.
8. IF the debtor has no linked GCash account, THEN THE Platform SHALL disable the withdrawal action and display a prompt to link a GCash account before proceeding.

---

### Requirement 10: Agency Dashboard

**User Story:** As a collection agency operator, I want a dashboard showing portfolio recovery progress and debtor activity, so that I can monitor the earn-to-pay program effectiveness.

#### Acceptance Criteria

1. THE Agency_Dashboard SHALL display a portfolio overview showing total accounts, total recovered amount (in PHP to 2 decimal places), and average recovery rate (as a percentage to 2 decimal places).
2. THE Agency_Dashboard SHALL display a "Walang Trabaho" monitor showing the most recent 50 NLP trigger events, each with a confidence score (displayed as a value from 0.00 to 1.00) and a timestamp.
3. THE Agency_Dashboard SHALL display a paginated account list (25 accounts per page) with status badges indicating: onboarding, active, holiday, completed, and inactive states.
4. THE Agency_Dashboard SHALL display a paginated earnings log (25 entries per page) showing split transactions with date, debtor name, gross amount, debt_share, and debtor_share, all monetary values displayed in PHP to 2 decimal places.
5. WHEN a new split transaction occurs, THE Agency_Dashboard SHALL update the earnings log and portfolio metrics within 3 seconds via Socket.io.
6. THE Agency_Dashboard SHALL provide an export function to download all earnings log records matching the current view as a CSV file containing columns: date, debtor name, gross amount, debt_share, and debtor_share.
7. THE Agency_Dashboard SHALL render all interface elements in English.
8. IF the Socket.io connection is lost, THEN THE Agency_Dashboard SHALL display a visible connection-status indicator and attempt to reconnect automatically at intervals of no more than 10 seconds.
9. IF the portfolio contains zero accounts, THEN THE Agency_Dashboard SHALL display an empty state message indicating no accounts are available.

---

### Requirement 11: Demo and Simulation Panel

**User Story:** As a hackathon presenter, I want a demo panel that simulates the entire platform flow with pre-loaded data, so that judges can understand the full concept within minutes.

#### Acceptance Criteria

1. THE Demo_Panel SHALL include pre-loaded demo debtor profiles: Maria (BPO skills, ₱45,000 debt), Ronnie (delivery skills, ₱28,000 debt), Ana (creative skills, ₱62,000 debt), and Ben (basic skills, ₱15,000 debt), each with distinct skill sets and statuses.
2. THE Demo_Panel SHALL provide a "Simulate SMS Trigger" button that sends a simulated "walang trabaho" SMS and displays the NLP_Classifier response with confidence score within 2 seconds of button press.
3. THE Demo_Panel SHALL provide a "Simulate Task Completion" button that triggers the full Split_Engine flow for a selected demo debtor with a configurable earning amount between ₱100 and ₱10,000.
4. WHEN a simulation is triggered, THE Demo_Panel SHALL display the debtor view, agency view, and wallet view simultaneously in a split-screen layout showing all three panels on screen without scrolling.
5. THE Demo_Panel SHALL provide a "Run Full Demo" button that auto-walks through the entire flow: SMS trigger → onboarding → gig matching → task completion → split → dashboard update, with a pause of 2 to 4 seconds between each step.
6. WHEN the "Run Full Demo" sequence completes, THE Demo_Panel SHALL display a summary showing the debt balance before and after, the split amounts allocated, the wallet transaction entries created, and the debtor status transitions that occurred during the simulation.
7. IF a simulation step fails during the "Run Full Demo" sequence, THEN THE Demo_Panel SHALL pause the sequence, highlight the failed step, and display an error message indicating which step failed and the reason.

---

### Requirement 12: Design System and UI Standards

**User Story:** As a developer, I want a consistent design system applied across all platform screens, so that the product looks polished and professional for the hackathon demo.

#### Acceptance Criteria

1. THE Platform SHALL use Brand Blue (#1B4F8A) for primary buttons and headers across all screens.
2. THE Platform SHALL use Accent Amber (#E8A020) for progress indicators and highlights across all screens.
3. THE Platform SHALL use Success Green (#1D9E75) for confirmation states and Collection_Holiday badges.
4. THE Platform SHALL use the Inter font family for all text elements, with a fallback stack of system sans-serif fonts (e.g., -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif) applied when Inter is unavailable.
5. THE Platform SHALL render all debtor-facing screens at 375px viewport width without horizontal scrolling, without content truncation that hides actionable elements, and with touch targets of at least 44×44px.
6. THE Platform SHALL use Lucide React for all iconography.
7. THE Platform SHALL use Recharts for all chart and data visualization components.
8. THE Platform SHALL use Filipino language for all debtor-facing copy, phrasing messages in terms of positive outcomes (e.g., progress acknowledgment, next-step guidance) and SHALL NOT use language that references legal action, threats of punishment, shame, or negative consequences of non-payment.

---

### Requirement 13: Landing Page

**User Story:** As a hackathon judge, I want to understand the TrabahoBayad concept within 10 seconds of viewing the landing page, so that I can quickly grasp the value proposition.

#### Acceptance Criteria

1. THE Platform SHALL display the tagline "Earn. Split. Clear." on the landing page above the fold, rendered at a minimum font size of 24px and positioned as the first heading visible within the viewport on a 375px-wide screen without scrolling.
2. THE Platform SHALL display a 3-step flow diagram on the landing page with each step labeled ("Earn", "Split", "Clear") and connected by directional indicators, fully visible within the viewport on a 375px-wide screen without scrolling.
3. THE Platform SHALL provide a "Try Demo" call-to-action button on the landing page, visible without scrolling on a 375px-wide screen, that navigates to the Demo_Panel.
4. THE Platform SHALL display the TrabahoBayad brand name and logo on the landing page above the fold within the viewport on a 375px-wide screen.
5. THE Platform SHALL load the landing page and render all above-the-fold content within 3 seconds on a 4G mobile connection with 10 Mbps throughput.
6. WHEN a user activates the "Try Demo" button, THE Platform SHALL navigate to the Demo_Panel within 1 second without requiring authentication or account creation.

---

### Requirement 14: Serialization and Data Persistence

**User Story:** As a developer, I want all platform data reliably persisted and retrievable, so that debtor profiles, transactions, and wallet states survive between sessions.

#### Acceptance Criteria

1. THE Platform SHALL serialize all debtor profiles, debt records, transaction histories, and wallet states to the Neon PostgreSQL database using Drizzle ORM, storing all monetary values with exactly 2 decimal places of precision.
2. WHEN a debtor profile is retrieved from the database, THE Platform SHALL parse the stored record into a typed Debtor object with all fields populated to their original values.
3. THE Platform SHALL serialize split transaction records including gross_amount (range: 0.01 to 999,999,999.99), debt_share, debtor_share, split_ratio (range: 0.00 to 1.00), and timestamp (stored in ISO 8601 format with millisecond precision).
4. FOR ALL valid split transaction records, serializing then parsing SHALL produce an object where all numeric fields match to 2 decimal places, all string fields match exactly, and all timestamps match to millisecond precision.
5. FOR ALL valid debtor profile records, serializing then parsing SHALL produce an object where all numeric fields match to 2 decimal places, all string fields match exactly, and all date fields match to millisecond precision.
6. IF the database connection fails during a write operation, THEN THE Platform SHALL queue the operation in memory and retry up to 3 times with a 1-second delay between attempts before returning an error response to the caller indicating the write failure.
7. THE Platform SHALL serialize wallet state records including current balance (range: 0.00 to 999,999,999.99), last transaction reference, and last updated timestamp to the Neon PostgreSQL database using Drizzle ORM.
