# TrabahoBayad 💼💰

> **Earn. Split. Clear.**
> *An AI-powered earn-to-pay debt rehabilitation platform for the Philippines.*

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B-green?logo=node.js)](https://nodejs.org)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react)](https://react.dev)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-336791?logo=postgresql)](https://neon.tech)
[![Built for PH](https://img.shields.io/badge/Built%20for-Philippines%20🇵🇭-0038A8)](https://trabahabayad.com)

---

## 📖 What is TrabahoBayad?

**TrabahoBayad** (Filipino: *Trabaho* = Work, *Bayad* = Pay) is a three-sided marketplace that solves a fundamental gap in Philippine debt collection:

> *Filipino debtors are not refusing to pay — they have no income to pay with.*

When a debtor replies **"walang trabaho"** (no work) to a collection message, traditional agencies mark them as a write-off. TrabahoBayad treats it as an **automated onboarding trigger** — matching that debtor with micro-gig opportunities based on their skills, intercepting their earnings through an escrow wallet, and automatically routing a percentage to clear their debt.

**No harassment. No shame. Just income that pays itself forward.**

---

## 🚨 The Problem

| Stakeholder | The Pain |
|---|---|
| **Debtors** | Called 6× daily. 'Walang trabaho' is a dead end, not a solution. Bad CIC record blocks NBI clearance, employment, and future credit. |
| **Collection Agencies** | 80% of accounts never recovered. Every tactic assumes debtor has money — when they don't, there's nothing left to offer. |
| **Creditors / Banks** | Written-off portfolios sit at ₱0 value. No mechanism exists to convert a debtor's skills into actual repayment. |

---

## ✅ The Solution

TrabahoBayad connects three parties in a single flow:

```
Debtor skills → AI matching → Micro-gig work → Escrow wallet
                                                      ↓
                                          70% to debt | 30% to debtor
                                                      ↓
                                         Debt cleared → CIC restored
```

1. **Debtor registers** — inputs skills, debt amount, bank, and split preference
2. **AI matches gigs** — Claude/Gemini API scores every available task against debtor profile
3. **Debtor applies** — client reviews skills and approves application
4. **Work completed** — debtor submits proof (photo, file, text)
5. **Client approves & pays** — payment lands in platform escrow wallet
6. **Auto-split executes** — 70% routed to debt, 30% to debtor's withdrawable balance
7. **Real-time update** — debt gauge animates, wallet updates, SMS celebration fires
8. **Collection Holiday** — all collection calls and notices paused automatically

---

## 🏗️ Tech Stack

### Frontend
| Technology | Purpose |
|---|---|
| React 18 + Vite | Debtor app, client portal, agency dashboard |
| Tailwind CSS | Mobile-first responsive UI (375px → desktop) |
| React Router v6 | Client-side routing |
| Recharts | Debt gauge, progress charts |
| Lucide React | Icon system |
| Socket.io-client | Real-time debt balance updates |

### Backend
| Technology | Purpose |
|---|---|
| Node.js + Express | REST API server |
| Drizzle ORM | Type-safe database queries |
| Neon PostgreSQL | Serverless primary database |
| Socket.io | Real-time WebSocket events |

### AI / Intelligence
| Technology | Purpose |
|---|---|
| Claude API (`claude-sonnet-4-6`) | Gig matching scorer, NLP classifier, financial coaching |
| Gemini API (fallback) | Free tier alternative — `gemini-2.0-flash-lite` |

### Payments
| Technology | Purpose |
|---|---|
| Xendit API | BSP-licensed escrow wallet + disbursement |
| GCash for Business | Debtor withdrawal to personal wallet |
| Maya Business | Alternate payout rail |
| InstaPay / PESONet | Bank-to-bank settlement transfers |

### Notifications
| Technology | Purpose |
|---|---|
| Semaphore PH | SMS in Filipino — OTP, payment alerts, celebrations |

### Hosting
| Technology | Purpose |
|---|---|
| Vercel | Frontend — edge-deployed, global CDN |
| Railway | Backend API — auto-scaling |

---

## 🗂️ Project Structure

```
trabahabayad/
├── frontend/                        # React 18 + Vite
│   └── src/
│       ├── context/
│       │   └── AuthContext.tsx      # Auth state — JWT + debtor session
│       ├── components/
│       │   ├── ui/                  # DebtGauge, SplitBar, GigCard, etc.
│       │   ├── debtor/              # Debtor-specific components
│       │   └── agency/              # Agency dashboard components
│       └── pages/
│           ├── Landing.tsx          # / — Role selector (Debtor / Client / Agency)
│           ├── Onboard.tsx          # /onboard — 4-step registration wizard
│           ├── Holiday.tsx          # /holiday — Collection holiday confirmation
│           ├── Dashboard.tsx        # /dashboard — Debt gauge + AI Financial Planner
│           ├── GigFeed.tsx          # /gigs — AI skill-matched gig feed
│           ├── Wallet.tsx           # /wallet — Split visualization + withdrawal
│           ├── Profile.tsx          # /profile — Debtor profile + PTP history
│           ├── Applications.tsx     # /applications — Active task tracker
│           ├── Agency.tsx           # /agency — Portfolio + PTP + earnings log
│           └── client/
│               ├── Login.tsx        # /client/login
│               ├── Dashboard.tsx    # /client/dashboard
│               ├── PostTask.tsx     # /client/post-task
│               ├── Tasks.tsx        # /client/tasks
│               ├── Submissions.tsx  # /client/submissions — Approve & pay
│               └── Billing.tsx      # /client/billing
│
├── backend/                         # Node.js + Express
│   └── src/
│       ├── routes/
│       │   ├── auth.ts              # Register, login, /me
│       │   ├── debtors.ts           # Debtor profile CRUD
│       │   ├── gigs.ts              # Gig feed + AI match scoring
│       │   ├── applications.ts      # Apply, approve, reject, submit proof
│       │   ├── wallet.ts            # Balances, withdrawal
│       │   ├── webhooks.ts          # Xendit payout webhook → split engine
│       │   ├── arrangements.ts      # Monthly PTP arrangement
│       │   ├── notifications.ts     # Bell notifications
│       │   └── agency.ts            # Portfolio, PTP log, earnings
│       ├── services/
│       │   ├── splitEngine.ts       # THE CORE — auto-split on every payout
│       │   ├── claudeAI.ts          # Gig matching, NLP, financial coaching
│       │   ├── xendit.ts            # Escrow + disbursement
│       │   ├── semaphore.ts         # Filipino SMS
│       │   └── socket.ts            # Socket.io rooms + events
│       └── db/
│           ├── schema.ts            # Drizzle schema — all 12 tables
│           ├── seed.ts              # Demo profiles: Maria, Ronnie, Ana, Ben
│           └── index.ts             # Neon connection
│
└── .kiro/                           # Kiro IDE spec files
    └── specs/trabahobayad-mvp/
        ├── requirements.md
        ├── design.md
        └── tasks.md
```

---

## 🗄️ Database Schema (Key Tables)

```sql
debtors              — profile, skills, debt balance, split ratio, holiday status
debt_accounts        — individual debt per creditor
gig_listings         — available tasks from clients + Serbiz
skill_matches        — AI match scores per debtor-gig pair
task_applications    — apply → approve → in_progress → submitted → completed
earnings             — every payout event with split calculation
xendit_accounts      — per-debtor escrow wallet
split_transactions   — payment routing audit trail (BSP-compliant 5yr retention)
payment_arrangements — monthly PTP target per debtor
ptp_records          — every Promise to Pay: date, amount, kept/broken
notifications        — in-app bell alerts (due date, milestone, approval)
monthly_payment_progress — month-by-month target vs actual tracking
```

---

## 🚀 Getting Started

### Prerequisites
- Node.js v18+
- npm v9+
- A [Neon](https://neon.tech) account (free)
- A [Google AI Studio](https://aistudio.google.com) API key (free, no credit card)

### 1. Clone the repository
```bash
git clone https://github.com/yourusername/trabahabayad.git
cd trabahabayad
```

### 2. Set up the backend
```bash
cd backend
npm install
cp .env.example .env
```

### 3. Fill in your `.env`
```env
# Database — get from neon.tech (free)
DATABASE_URL=postgresql://[user]:[pass]@[host].neon.tech/trabahabayad?sslmode=require

# AI — get from aistudio.google.com (free, no credit card)
GEMINI_API_KEY=AIza...

# OR use Anthropic Claude (free $5 credit at console.anthropic.com)
ANTHROPIC_API_KEY=sk-ant-api03-...

# Payments — use MOCK for local development
XENDIT_SECRET_KEY=MOCK_FOR_DEMO
AGENCY_SETTLEMENT_GCASH=09000000000

# SMS — use MOCK for local development
SEMAPHORE_API_KEY=MOCK_FOR_DEMO
SEMAPHORE_SENDER_NAME=TrabahoBayad

# App
JWT_SECRET=your_secret_key_here
PORT=3000
NODE_ENV=development
VITE_API_URL=http://localhost:3000
VITE_SOCKET_URL=http://localhost:3000
```

### 4. Run database migration and seed
```bash
npx drizzle-kit push
node src/db/seed.ts
```

### 5. Start the backend
```bash
npm run dev
# Server running on http://localhost:3000
```

### 6. Set up and start the frontend
```bash
cd ../frontend
npm install
npm run dev
# App running on http://localhost:5173
```

---

## 🧪 Demo Accounts

Pre-seeded for immediate testing:

| Role | Email / Phone | Password | Profile |
|---|---|---|---|
| Debtor | `09171234001` | `demo123` | Maria Santos — ₱45,000 debt, BPO skills |
| Debtor | `09171234002` | `demo123` | Ronnie dela Cruz — ₱28,000 debt, delivery |
| Debtor | `09171234003` | `demo123` | Ana Reyes — ₱62,000 debt, creative skills |
| Debtor | `09171234004` | `demo123` | Ben Manalo — ₱15,000 debt, basic skills |
| Client | `client@demo.com` | `demo123` | ABC Company — has active task posted |
| Agency | `agency@demo.com` | `demo123` | Demo Agency — full portfolio view |

---

## 🎬 Live Demo Flow

Open two browser windows side by side:

**Window 1** → `localhost:5173` — log in as Maria Santos (debtor)

**Window 2** → `localhost:5173/client` — log in as ABC Company (client)

1. Maria browses gig feed — sees **"Data Entry — Product Listings"** at **87% match**
2. Maria applies — writes cover message about her data entry skills
3. **Window 2**: ABC Company sees application → clicks **"Aprubahan"**
4. Maria gets notified → clicks **"Simulan ang Trabaho"**
5. Maria marks task done → submits text proof
6. **Window 2**: ABC Company reviews proof → clicks **"I-Approve at Bayaran"**
7. **Watch both windows simultaneously:**
   - Maria's debt gauge animates: ₱45,000 → ₱44,405
   - Maria's wallet: ₱595 to debt, ₱255 withdrawable
   - Agency dashboard: recovery total increases
8. SMS toast fires: *"Magaling! ₱595 na ang nabayaran sa iyong utang!"*

---

## 🌟 Key Features

### For Debtors
- 🧠 **AI Skill Matching** — Claude/Gemini scores every gig against your skills. Best fit first.
- 💼 **Gig Categories** — Online tasks, delivery, cleaning, computer work, tutoring, errands
- ☮️ **Collection Holiday** — All calls and notices paused after first completed task
- 💰 **Escrow Auto-Split** — 70% to debt, 30% to you. Automatic. Before you can spend it.
- 📊 **AI Financial Planner** — Personalized savings + budget advice in Filipino after each earning
- 🏅 **Skill Badges** — Credentials earned through gig work, kept after debt is cleared
- 📜 **Debt Freedom Certificate** — Shareable digital certificate when debt is fully cleared

### For Clients / Employers
- 📋 **Task Posting** — Post tasks in 8 categories with detailed instructions
- 👁️ **Application Review** — See anonymized worker skills + cover message before approving
- ✅ **Proof Review** — View submitted work (text, photos, files) before approving payment
- 💳 **Auto-Payment** — Confirm → payment splits automatically. No manual transfer needed.
- 📈 **Dashboard** — Track active tasks, completions, total spent, hours saved

### For Collection Agencies
- 📊 **Portfolio Dashboard** — Total OB, monthly recovery, active earners, at-risk accounts
- 📋 **PTP Tracker** — Log every Promise to Pay. Track kept vs broken. Broken counter per debtor.
- 🎯 **Monthly Arrangement** — Set monthly targets. Track debtor progress vs commitment.
- 🔔 **Notification Engine** — Auto-alerts 7 days, 3 days, 1 day before due date
- 📥 **Walang Trabaho Monitor** — Live feed of NLP-triggered accounts and conversion rates
- 📤 **CSV Export** — Full earnings log, PTP history, portfolio report

---

## 🔌 Core API Endpoints

```
POST  /api/auth/register           — Debtor registration (one time only)
POST  /api/auth/login              — Login → JWT token
GET   /api/auth/me                 — Restore session from token

GET   /api/gigs/feed/:debtor_id    — AI skill-matched + sorted gig feed
POST  /api/applications            — Apply for a gig (with cover message)
PATCH /api/applications/:id/approve — Client approves application
PATCH /api/applications/:id/submit  — Debtor submits completed work + proof
POST  /api/client/applications/:id/approve — Client approves work → triggers payment

POST  /api/webhooks/xendit-payout  — Xendit fires this → split engine runs
GET   /api/wallet/:debtor_id       — Get all wallet balances
POST  /api/wallet/withdraw         — Debtor withdraws their 30% share

POST  /api/arrangements            — Set monthly PTP arrangement
POST  /api/ptp                     — Log a Promise to Pay
GET   /api/notifications/:id       — Get bell notifications
```

---

## ⚡ Real-time Events (Socket.io)

| Event | Direction | Payload |
|---|---|---|
| `join_debtor` | Client → Server | `debtor_id` |
| `join_client` | Client → Server | `client_id` |
| `new_application` | Server → Client | Worker ID, task, timestamp |
| `task_submitted` | Server → Client | Submission details + proof |
| `balance_update` | Server → Debtor | New balance, debt paid, debtor earned |
| `payment_received` | Server → Debtor | Task title, gross, split amounts |
| `application_approved` | Server → Debtor | Task title, next steps |
| `new_gig` | Server → All Debtors | New task posted by client |
| `agency_update` | Server → Agency | Recovery total, new payment |

---

## 📐 Split Engine Logic

The core of TrabahoBayad — runs on backend only, never trusted to frontend:

```typescript
// POST /api/webhooks/xendit-payout
async function executeSplit(debtor_id: string, gross_amount: number) {
  const debtor = await db.query.debtors.findFirst({ where: eq(debtors.id, debtor_id) });
  const split_ratio = debtor.split_ratio ?? 0.70; // default: 70% to debt

  const debt_share   = Math.round(gross_amount * split_ratio * 100) / 100;
  const debtor_share = Math.round((gross_amount - debt_share) * 100) / 100;

  // 1. Route debt share to agency settlement wallet via Xendit
  await xendit.disbursements.create({ amount: debt_share, ... });

  // 2. Add debtor share to withdrawable balance (NOT auto-sent to GCash)
  await db.update(xenditAccounts)
    .set({ withdrawable_balance: sql`withdrawable_balance + ${debtor_share}` });

  // 3. Reduce debt balance
  await db.update(debtors)
    .set({ debt_balance: sql`debt_balance - ${debt_share}` });

  // 4. Push real-time update to debtor UI
  io.to(debtor_id).emit('balance_update', { new_debt_balance, debt_paid, debtor_earned });

  // 5. Send Filipino SMS celebration
  await semaphore.send(phone, `Magaling! ₱${debt_share} na ang nabayaran sa iyong utang!`);
}
```

---

## 🇵🇭 Philippine-Specific Design

TrabahoBayad is built Filipino-first — not adapted from a foreign product:

- **GCash + Maya** as primary payment rails (94M GCash users)
- **Semaphore PH** for SMS — Filipino language copy throughout debtor UI
- **Xendit** — BSP EMI-licensed escrow (inherits regulatory coverage)
- **CIC integration** — Credit Information Corporation record restoration path
- **Barangay platform partners** — Barangay360, eBarangay.ph, BARS PH, BarangayConnect
- **Government program referrals** — TESDA, DTI Negosyo, DOLE AKAP, DSWD 4Ps
- **BSP + SEC compliant** by design — no harassment tactics, full audit trail

---

## 🗺️ Roadmap

| Phase | Timeline | Milestone |
|---|---|---|
| **MVP** | Now | Core debtor-client flow, escrow wallet, AI matching, agency dashboard |
| **Phase 2** | Month 1–3 | Serbiz.app API, Barangay360 referral network, TESDA skill upgrades |
| **Phase 3** | Month 3–6 | DOLE/DTI MOA, first bank corporate task client, React Native app |
| **Phase 4** | Month 6+ | White-label SaaS, debt intelligence API, CIC auto-reporting, national rollout |

---

## 🤝 Partnership Targets

| Tier | Partner | Role |
|---|---|---|
| **Gig Supply** | Serbiz.app | Primary micro-gig task matching engine |
| **Payment Rail** | Xendit | BSP-licensed escrow and disbursement |
| **Distribution** | Barangay360, eBarangay.ph, BARS PH | 42,010 barangay referral network |
| **Livelihood** | TESDA, DTI, DOLE | Skill upgrades and government program access |
| **Corporate Tasks** | BDO, BPI, fintech lenders | Upload their own tasks, recover written-off debt |

---

## 📊 The Market Opportunity

| Metric | Figure |
|---|---|
| Filipinos in debt default | 10M+ |
| Philippine household debt (2025) | $64.7 billion (decade high) |
| Tala PH disbursements (2024 alone) | ₱109 billion |
| Filipino gig workers active | 15M+ |
| Barangays in the Philippines | 42,010 |
| Platforms combining gig + escrow + PH debt | **0** |

---

## 📜 Compliance & Legal

| Law / Regulation | How TrabahoBayad Complies |
|---|---|
| RA 10173 — Data Privacy Act | Debtor data encrypted, NPC-registered, explicit consent per field |
| RA 11127 — National Payment Systems Act | Xendit (BSP EMI) as payment operator — inherited coverage |
| BSP Circular 1108 | Full transaction audit trail, 5-year retention, dispute resolution flow |
| SEC MC 18-2019 — Collection Conduct | Zero harassment by design — no calls, no threats, documented |
| RA 10175 — Cybercrime Prevention Act | HTTPS everywhere, encrypted PII fields, penetration-tested |

---

## 🙌 Contributing

Contributions are welcome. Please open an issue first to discuss what you'd like to change.

1. Fork the repository
2. Create your feature branch: `git checkout -b feature/your-feature`
3. Commit your changes: `git commit -m 'Add: your feature description'`
4. Push to the branch: `git push origin feature/your-feature`
5. Open a Pull Request

---

## 📄 License

MIT License — see [LICENSE](LICENSE) for details.

---

## 👨‍💻 Built By

Built in the Philippines, for Filipinos, for the industry that needs to change.

**TrabahoBayad** — *Earn. Split. Clear.*

> *"We don't collect debt. We create income — and automatically route part of it to clear what's owed. The debtor earns their way out. The creditor gets paid. AI makes it happen without a single harassing phone call."*

---

<div align="center">
  <strong>🇵🇭 Philippines · Laguna · 2025</strong><br>
  <em>Built with ❤️ for 10 million Filipinos who want to pay.</em>
</div>
