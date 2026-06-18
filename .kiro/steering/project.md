# TrabahoBayad — Project Steering

## Tech Stack (NON-NEGOTIABLE — follow exactly)
- Frontend: React 18 + Vite + Tailwind CSS + React Router v6
- Backend: Node.js + Express
- Database: Neon PostgreSQL + Drizzle ORM
- AI: Anthropic Claude API (model: claude-sonnet-4-6)
- Payments: Xendit API (sandbox mode for MVP)
- SMS: Semaphore PH API
- Real-time: Socket.io
- Icons: Lucide React
- Charts: Recharts
- Hosting: Vercel (frontend) + Railway (backend)

## Project Structure
- /frontend — React + Vite app
- /backend — Node.js + Express API
- All API calls use /api prefix
- All environment variables in .env (never hardcode keys)

## Design System
- Brand Blue: #1B4F8A (primary buttons, headers)
- Accent Amber: #E8A020 (progress, highlights)
- Success Green: #1D9E75 (confirmations, holiday badge)
- Background: #F8FAFC
- Font: Inter (Google Fonts)
- Border radius: 12px cards, 8px inputs
- Mobile-first: design for 375px width

## Filipino Language Rules
- All debtor-facing UI copy must be in Filipino (Tagalog)
- English only for: agency dashboard, technical labels
- SMS messages always in Filipino
- Encouraging tone — NEVER threatening language

## Critical Business Rules
- Split engine runs on BACKEND ONLY — never trust frontend math
- Default split: 70% to debt, 30% to debtor (stored as 0.70)
- Money NEVER goes to debtor's GCash first — escrow wallet holds all funds
- Collection holiday activates on first task completion, expires after 30 days inactivity
- Debt balance can never go below 0
