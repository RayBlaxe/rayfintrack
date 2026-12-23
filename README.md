# 💰 RayFin — Personal Finance Dashboard

> A mobile-first personal finance PWA built with **Next.js 16**, **Supabase**, and **Gemini AI**.  
> Track spending, manage budgets, scan receipts, and get AI-powered financial advice — all in one app.

---

## 📋 Table of Contents

- [Overview](#overview)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Database Schema](#database-schema)
- [Application Pages & Features](#application-pages--features)
- [API Routes](#api-routes)
- [Business Logic & Key Calculations](#business-logic--key-calculations)
- [Real-time System](#real-time-system)
- [AI Integration (Gemini)](#ai-integration-gemini)
- [Authentication & Security](#authentication--security)
- [Data Flow Diagrams](#data-flow-diagrams)
- [Project Structure](#project-structure)
- [Environment Variables](#environment-variables)
- [Getting Started](#getting-started)

---

## Overview

**RayFin** is a personal expense & budget tracker designed for a single user (Ray). It operates as a **Progressive Web App (PWA)** installable on mobile, with a dark-mode-first UI. The core philosophy is to give a complete financial snapshot at a glance: net worth, today's safe-to-spend amount, budget burn rate, savings goals, and asset tracking.

Key capabilities:
- 📊 **Dashboard** — real-time financial health metrics at a glance
- 🤖 **AI Advisor (RayFin AI)** — chat-based transaction logging & financial consultation powered by Gemini
- 📷 **Receipt Scanner** — photograph a receipt and AI auto-extracts the transaction details
- 📅 **Budget Management** — monthly category budgets with daily limit guardrails
- 🎯 **Goals** — savings goals with progress tracking
- 🏦 **Wallets & Assets** — full net worth view across all accounts and asset types
- 📄 **Transactions** — filterable, searchable full transaction history

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Framework** | Next.js 16 (App Router) |
| **Language** | TypeScript 7 |
| **UI** | React 19 + Tailwind CSS v4 |
| **Components** | Radix UI primitives + shadcn/ui pattern |
| **Animation** | Framer Motion 13 |
| **Charts** | Recharts 3 |
| **Database** | Supabase (PostgreSQL) |
| **Auth** | Supabase Auth (Email/Password) |
| **Real-time** | Supabase Realtime (Postgres CDC) |
| **AI** | Google Gemini API (`@google/genai`) — models: `gemini-3.8-flash` for the advisor (falls back to `gemini-3.5-flash-lite`), `gemini-3.5-flash-lite` for receipt scanning |
| **PWA** | `@ducanh2912/next-pwa` |
| **Package Manager** | Bun |
| **Date Handling** | `date-fns` |

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                     CLIENT (Browser / PWA)              │
│                                                         │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐             │
│  │  Pages   │  │  Hooks   │  │  Context │             │
│  │ (App     │◄─┤ (Data    │  │ (Auth)   │             │
│  │  Router) │  │  Layer)  │  └──────────┘             │
│  └────┬─────┘  └────┬─────┘                           │
│       │             │                                   │
│       ▼             ▼                                   │
│  ┌────────────────────────┐  ┌──────────────────────┐  │
│  │  lib/queries.ts        │  │  RealtimeProvider    │  │
│  │  (Supabase client ops) │  │  (Supabase Realtime) │  │
│  └────────────┬───────────┘  └──────────┬───────────┘  │
└───────────────┼──────────────────────────┼─────────────┘
                │                          │
                ▼                          ▼
┌──────────────────────────────────────────────────────────┐
│                    SUPABASE (Backend)                    │
│                                                          │
│  ┌──────────────┐  ┌────────────┐  ┌────────────────┐   │
│  │  PostgreSQL  │  │   Auth     │  │   Realtime     │   │
│  │  (tables)    │  │  (users)   │  │   (CDC events) │   │
│  └──────────────┘  └────────────┘  └────────────────┘   │
└──────────────────────────────────────────────────────────┘
                │
                ▼
┌──────────────────────────────────────────────────────────┐
│                 NEXT.JS API ROUTES (Server)              │
│                                                          │
│  POST /api/advisor       → Gemini AI chat                │
│  POST /api/scan-receipt  → Gemini vision receipt scan    │
│  POST /api/auth/register → User registration (admin SDK) │
└──────────────────────────────────────────────────────────┘
                │
                ▼
┌──────────────────────────────────────────────────────────┐
│               GOOGLE GEMINI API (External)              │
│  Chat: gemini-3.8-flash → gemini-3.5-flash-lite         │
│  Receipt OCR: gemini-3.5-flash-lite                     │
└──────────────────────────────────────────────────────────┘
```

### Key Architectural Decisions

- **No dedicated backend server** — Next.js API routes handle all server-side logic
- **Row Level Security (RLS)** — Supabase RLS ensures users only see their own data
- **Client-side data fetching** — Each hook fetches directly from Supabase via the browser client (anon key). The session cookie is managed by `@supabase/ssr`
- **Real-time pub/sub** — A lightweight event bus (`lib/realtimeEvents.ts`) decouples Supabase Realtime events from individual data hooks
- **PWA-first** — The app is installable, works offline for previously loaded views, and respects iOS safe areas

---

## Database Schema

### Tables

#### `accounts`
Represents each wallet/bank account/e-wallet with its current running balance.

| Column | Type | Description |
|---|---|---|
| `id` | uuid (PK) | Unique ID |
| `user_id` | uuid (FK) | Supabase auth user |
| `account_name` | enum | One of the supported account types |
| `current_balance` | numeric | Live balance, kept in sync by the `trg_sync_account_balance` trigger |
| `updated_at` | timestamptz | Last balance update |

**Supported account names:** `BCA`, `CIMB_NIAGA`, `CIMB_OCTO_PAY`, `SEABANK`, `SHOPEEPAY`, `GOPAY`, `DANA`, `CASH`, `MEGA_SYARIAH`, `E-WALLET`, `OTHER`

> `MEGA_SYARIAH` is treated as a **credit card** account — its negative balance contributes to `ccDebt` in net worth calculation.

---

#### `transactions`
Every financial movement (expense, income, or internal transfer).

| Column | Type | Description |
|---|---|---|
| `id` | uuid (PK) | Unique ID |
| `user_id` | uuid (FK) | Owner |
| `transaction_date` | date | Date of the transaction (`YYYY-MM-DD`) |
| `source_account` | enum | Account money came from |
| `destination_account` | enum \| null | For transfers: target account |
| `flow_type` | enum | `EXPENSE`, `INCOME`, or `TRANSFER_INTERNAL` |
| `category` | text | Spending category (see categories below) |
| `subcategory` | text \| null | Optional sub-classification |
| `amount` | numeric | Transaction amount (always positive) |
| `merchant_name` | text \| null | Store/merchant name |
| `description` | text | Human-readable description |
| `raw_prompt` | text \| null | Original AI prompt (if created via AI Advisor) |
| `created_at` | timestamptz | Record creation timestamp |

**Flow types:**
- `EXPENSE` — money leaves an account; balance decremented
- `INCOME` — money enters an account; balance incremented
- `TRANSFER_INTERNAL` — money moves between two of the user's own accounts; source decremented, destination incremented

---

#### `budgets`
Monthly spending limits per category.

| Column | Type | Description |
|---|---|---|
| `id` | uuid (PK) | Unique ID |
| `user_id` | uuid (FK) | Owner |
| `month_year` | text | Format: `YYYY-MM` (e.g. `2026-11`) |
| `category` | text | Category this limit applies to |
| `limit_amount` | numeric | Maximum allowed spend for the month |

---

#### `goals`
Savings targets.

| Column | Type | Description |
|---|---|---|
| `id` | uuid (PK) | Unique ID |
| `user_id` | uuid (FK) | Owner |
| `title` | text | Goal name |
| `target_amount` | numeric | Amount to reach |
| `current_amount` | numeric | Amount saved so far |
| `deadline` | date \| null | Optional target date |
| `category` | enum | `EMERGENCY`, `ASSET`, `DREAM`, `EDUCATION`, `TRAVEL`, `OTHER` |
| `icon` | text | Emoji icon |
| `is_achieved` | boolean | True when `current_amount >= target_amount` |
| `notes` | text \| null | Optional notes |
| `created_at` / `updated_at` | timestamptz | Timestamps |

---

#### `assets`
Non-account assets (property, investments, gold, etc.) for net worth tracking.

| Column | Type | Description |
|---|---|---|
| `id` | uuid (PK) | Unique ID |
| `user_id` | uuid (FK) | Owner |
| `asset_name` | text | Descriptive name |
| `asset_type` | enum | `LIKUID` (liquid), `TETAP` (fixed), `INVESTASI` (investment) |
| `value` | numeric | Current estimated value |
| `account_id` | uuid \| null | Optional link to an account |
| `notes` | text \| null | Optional notes |
| `created_at` / `updated_at` | timestamptz | Timestamps |

---

### Balance trigger

#### `trg_sync_account_balance`
An `AFTER INSERT OR UPDATE OR DELETE` trigger on `transactions` that owns every `current_balance` change: it reverses the old row's effect and applies the new one. App code never calls `mutate_balance` or writes a balance to correct it (that would double-count); corrections are recorded as transactions.

---

## Application Pages & Features

### `/` — Dashboard

The main overview screen, a 12-column grid on desktop that stacks on mobile:

| Widget | Description |
|---|---|
| `DashboardHeader` | Greeting, month picker and notification bell |
| `HeroCard` | Safe-to-spend today (or overbudget amount, or surplus/deficit for past months) + month totals |
| `DailyBudgetCard` | Today's food spend vs food target, today's total vs general daily limit (current month only) |
| `NeedsWantsSavings` | 50/30/20 allocation with target ticks on each bar |
| `UpcomingBillsCard` | Recurring bills coming due |
| `CalendarHeatmap` | Monthly calendar coloured by daily spend intensity; tap a day to filter the transaction list |
| `RecentTransactions` | Last 10 transactions (or transactions for the selected calendar day) |
| `HealthScore` | Composite financial health score (0–100), see below |

---

### `/budgets` — Budget Management

Monthly category budget tracker with:
- **Summary cards** — total budget vs spent vs over-budget count
- **Daily limit section** — food daily limit + general daily limit (can be auto-calculated from safe-to-spend)
- **Category progress list** — each budget category shows a progress bar, spent amount, limit, and remaining
- **Telegram shortcut** — instructions to set budgets via the Telegram bot integration

---

### `/scanner` — Receipt Scanner

AI-powered receipt scanning flow:
1. User taps to open camera or select a photo
2. Image is uploaded to `POST /api/scan-receipt`
3. Gemini Vision extracts: merchant, amount, category, date, payment method
4. Result is shown with confidence badge (HIGH / MEDIUM / LOW)
5. User confirms → transaction is inserted and account balance updated atomically

---

### `/goals` — Savings Goals

CRUD interface for financial goals:
- Create goals with category, target amount, deadline, and emoji icon
- Update progress (manually set current saved amount)
- Goals automatically marked achieved when `current_amount >= target_amount`
- Achieved goals displayed in a separate "🏆 Tercapai" section

---

### `/wallets` — Wallets & Assets (Net Worth)

Net worth breakdown across:
- **Liquid accounts** — all bank & e-wallet balances
- **Credit card debt** — negative balances on CC accounts
- **Assets** — LIKUID, TETAP, INVESTASI types
- **NetWorthHero** — headline net worth + liquid coverage ratio (months of expenses covered)
- Tabs: Semua / Dompet / Aset / Utang/CC

---

### `/transactions` — Transaction History

Filterable full ledger view:
- Filter by month (MonthPicker)
- Filter by flow type (expense / income / transfer)
- Filter by category
- Shows full transaction metadata: date, merchant, category badge, account, amount

---

### `/advisor` — AI Financial Advisor (RayFin AI)

Chat interface with Gemini-powered assistant:
- **Text mode** — answers financial questions using real-time financial snapshot
- **Transaction mode** — parses natural language ("spent 50k at Indomaret today") into a structured transaction draft
- Displays `TransactionDraftCard` for review before saving
- One-tap save → `insertClientTransaction` → balance trigger

---

### `/profile` — User Profile

Account management (username, email display, sign out).

---

### `/login` & `/register` — Authentication

- Login: Supabase Auth email/password sign-in
- Register: hits `POST /api/auth/register` (uses service role key to create verified users, bypassing email confirmation)

---

## API Routes

### `POST /api/advisor`

**Purpose:** AI financial advisor chat

**Request body:**
```json
{
  "message": "beli makan siang 45000 pakai gopay",
  "history": [{ "role": "user", "content": "..." }, { "role": "assistant", "content": "..." }]
}
```

**Flow:**
1. Fetches real-time financial snapshot (account balances, monthly income/expense, budget limits) from Supabase using the user's session cookie
2. Builds a system prompt injecting the snapshot + current date (WIB timezone)
3. Calls Gemini with multi-turn conversation history
4. Parses JSON response — either `{ type: "TEXT" }` or `{ type: "TRANSACTION", draft: {...} }`
5. Validates/corrects transaction date to prevent AI date hallucination
6. Returns structured response to client

**Response (transaction detected):**
```json
{
  "type": "TRANSACTION",
  "content": "Oke, catat pengeluaran makan siang ya!",
  "draft": {
    "description": "Makan siang",
    "amount": 45000,
    "category": "Makanan & Minuman",
    "source_account": "GOPAY",
    "flow_type": "EXPENSE",
    "transaction_date": "2026-11-04",
    "merchant_name": null
  }
}
```

---

### `POST /api/scan-receipt`

**Purpose:** AI receipt OCR and data extraction

**Request:** `multipart/form-data` with field `image` (image file)

**Flow:**
1. Reads image file, converts to base64
2. Sends image + prompt to Gemini Vision
3. Extracts: merchant name, total amount, category, date, payment method, confidence level
4. Validates date to prevent hallucination
5. Returns `ScanResult` JSON

**Response:**
```json
{
  "merchant_name": "McDonald's",
  "amount": 65000,
  "category": "Makanan & Minuman",
  "transaction_date": "2026-11-04",
  "description": "Pembelian makanan McDonald's",
  "source_account": "GOPAY",
  "confidence": "HIGH"
}
```

---

### `POST /api/auth/register`

**Purpose:** Create new user accounts

**Request body:**
```json
{ "email": "user@email.com", "password": "secret", "username": "Ray" }
```

Uses **Supabase Admin SDK** with the service role key to create pre-verified users (skips email confirmation flow). This endpoint should be protected or removed in a multi-user production environment.

---

## Business Logic & Key Calculations

### Net Worth
```
liquidAssets = sum of balances of all NON credit card accounts
ccDebt       = sum of |negative balances| of credit card accounts  
assetValue   = sum of assets that are unlinked (no account_id) and AKTIF
netWorth     = liquidAssets + assetValue − ccDebt
```
Shared helper: `computeNetWorth` in `lib/financialEngine.ts`.

### Safe-to-Spend Daily
The core "how much can I spend today?" metric:
```
budgetBalance    = totalBudgetThisMonth − totalExpenseThisMonth − unpaidBillsThisMonth
daysRemaining    = calendar days left in the current month (min 1)
safeToSpendDaily = budgetBalance / daysRemaining   (negative = overbudget)
overBudgetAmount = max(−budgetBalance, 0)
```
If no budgets are set, it falls back to `liquidAssets / daysRemaining` (bills not subtracted) and the hero says so.

### 50/30/20 Split (Needs / Wants / Savings)
Computed by `compute503020` in `lib/financialEngine.ts`. Each expense is bucketed by `resolveExpenseBucket` (`lib/categoryBuckets.ts`): a custom category's own bucket wins, otherwise the lists in [Transaction Categories](#transaction-categories) apply.

```
baseline = custom target ?? sum of this month's budgets ?? income recorded ?? Rp 5.000.000
needs%   = needsSpent / baseline            (target 50%)
wants%   = wantsSpent / baseline            (target 30%)
savings  = savingsSpent + max(income − needsSpent − wantsSpent − savingsSpent, 0)
savings% = savings / baseline               (target 20%)
```

### Financial Health Score (0–100)
`computeFinancialHealthScore` in `lib/financialEngine.ts` adds four pillars:

| Pillar | Max | Calculation |
|---|---|---|
| **Budget adherence** | 35 | Starts at 35; needs above 50% of baseline and wants above 30% deduct points (floor 5) |
| **Liquidity runway** | 30 | Liquid assets ÷ average expense of the last 3 complete months (without history: 80% of baseline, score capped at 18) |
| **Liabilities** | 20 | Card + personal debt relative to 3 × baseline |
| **Savings & assets** | 15 | Asset value relative to the baseline |

### Account Balance Mutation
Saving, editing or deleting a transaction fires `trg_sync_account_balance`:
- `EXPENSE` → source account balance `-= amount`
- `INCOME` → source account balance `+= amount`
- `TRANSFER_INTERNAL` → source `-= amount`, destination `+= amount`

---

## Real-time System

RayFin uses a two-layer real-time architecture:

```
Supabase Realtime (WebSocket)
        │
        ▼
  RealtimeProvider (component, mounted on each page)
  - Subscribes to: transactions table (all events)
  - Subscribes to: accounts table (UPDATE events)
        │
        ▼
  triggerRefresh() — lib/realtimeEvents.ts
  (Simple pub/sub event bus: Set<() => void>)
        │
        ▼
  All data hooks (useAccounts, useTransactions, useBudgets, etc.)
  subscribeToRefresh() → call their own refetch()
```

This means: when the **Telegram bot** inserts a transaction or the AI Advisor saves one, all dashboard widgets refresh automatically within ~1 second without any page reload.

**Required Supabase setup:**
```sql
ALTER PUBLICATION supabase_realtime ADD TABLE transactions;
ALTER PUBLICATION supabase_realtime ADD TABLE accounts;
```

---

## AI Integration (Gemini)

Both AI features use the `@google/genai` SDK, with `responseMimeType: 'application/json'` to enforce structured output. The advisor tries `gemini-3.8-flash` first and falls back to `gemini-3.5-flash-lite` if that call fails; the receipt scanner uses `gemini-3.5-flash-lite`.

### Advisor System Prompt Design
The advisor prompt:
1. **Injects real-time data** — account balances, monthly income/expense totals, budget limits
2. **Anchors the current date** — WIB timezone (`Asia/Jakarta`) is used; date is explicitly stated to prevent hallucinated dates
3. **Provides strict output schema** — the model must return one of two JSON shapes (TEXT or TRANSACTION)
4. **Enumerates valid values** — account names, categories, and flow types are enumerated to constrain AI output

### Date Hallucination Guard
Both the advisor and scanner routes include a post-processing check:
```typescript
if (!draftDate || !/^\d{4}-\d{2}-\d{2}$/.test(draftDate) 
    || draftDate.startsWith('2023') 
    || draftDate.startsWith('2024') 
    || draftDate.startsWith('2025')) {
  data.draft.transaction_date = todayStr  // fall back to today
}
```

---

## Authentication & Security

### Auth Flow
```
User visits any route
        │
        ▼
  proxy.ts (Next.js Proxy, Node.js runtime)
  - updateSession() refreshes Supabase session from cookie
  - No session + not on /login or /register → redirect to /login
  - Has session + on /login or /register → redirect to /
        │
        ▼
  Supabase Auth cookie managed by @supabase/ssr
  - Browser client: lib/supabase/client.ts
  - Server client: lib/supabase/server.ts
  - Proxy session client: lib/supabase/middleware.ts
```

### API Route Security
- `/api/advisor` — reads user session from cookie via `createServerClient`; only reads the authenticated user's data
- `/api/scan-receipt` — requires an authenticated Supabase session (`401 Unauthorized`), validates MIME type (`image/jpeg`, `image/png`, `image/webp`, `image/heic` → `400`), and enforces a `5MB` maximum upload size (`413`)
- `/api/auth/register` — uses `SUPABASE_SERVICE_ROLE_KEY` (server-side only, never exposed to browser) and is gated by `ALLOW_REGISTRATION` / `INVITE_CODE`

### Registrasi & keamanan
Endpoint `POST /api/auth/register` memakai `SUPABASE_SERVICE_ROLE_KEY` dan **tertutup secara default** untuk mencegah pembuatan akun tanpa izin:
- Set `ALLOW_REGISTRATION=true` (server-side env) hanya saat memang ingin membuka registrasi publik.
- Alternatif lebih aman: biarkan `ALLOW_REGISTRATION=false` dan set `INVITE_CODE=<kode-rahasia>` di server env, lalu kirim `inviteCode` pada body request registrasi.
- Jika `ALLOW_REGISTRATION !== 'true'` dan `inviteCode` tidak cocok dengan `INVITE_CODE`, server mengembalikan `403 Forbidden` dengan pesan generik tanpa membocorkan konfigurasi.
- Jangan pernah menambahkan prefix `NEXT_PUBLIC_` pada `ALLOW_REGISTRATION`, `INVITE_CODE`, `SUPABASE_SERVICE_ROLE_KEY`, atau `GEMINI_API_KEY`.
- Semua perubahan saldo rekening akibat transaksi dikelola oleh trigger PostgreSQL `trg_sync_account_balance` pada `public.transactions` (jangan memanggil `mutate_balance` dari kode aplikasi agar tidak terjadi double-count).

### RLS
Supabase Row Level Security is expected to be enabled on all tables (`accounts`, `transactions`, `budgets`, `goals`, `assets`) with policies that restrict access to `auth.uid() = user_id`.

---

## Data Flow Diagrams

### Transaction via AI Advisor

```
User types in chat
        │
        ▼
AdvisorChat.tsx → POST /api/advisor
        │
        ├─► getFinancialSnapshot() → Supabase (accounts + transactions + budgets)
        │
        ▼
Gemini API (gemini-3.8-flash, fallback gemini-3.5-flash-lite)
        │
        ▼
Parse JSON response
        │
   type=TRANSACTION?
   ┌────┴────┐
  YES        NO
   │          │
   ▼          ▼
Show        Show
TransactionDraftCard    Text bubble
   │
User taps "Simpan"
   │
   ▼
insertClientTransaction() → Supabase INSERT transactions
   │
   ▼
trg_sync_account_balance (DB trigger) → UPDATE accounts
   │
   ▼
triggerRefresh() → all hooks refetch → UI updates
```

### Receipt Scanner Flow

```
User taps "Foto Struk" → opens camera/gallery
        │
        ▼
Image selected → preview shown → scanFile()
        │
        ▼
POST /api/scan-receipt (multipart form)
        │
        ▼
Gemini Vision (image + extraction prompt)
        │
        ▼
ScanResult JSON returned
        │
        ▼
Result card shown (amount, merchant, category, date, confidence)
        │
User taps "Simpan Transaksi"
        │
        ▼
insertClientTransaction() → Supabase INSERT (trigger updates balance)
        │
        ▼
"Tersimpan!" confirmation shown
```

---

## Project Structure

```
expense-dashboard/
├── app/                          # Next.js App Router
│   ├── layout.tsx                # Root layout (ThemeProvider, AppShell, PWA metadata)
│   ├── globals.css               # Tailwind v4 theme and design tokens
│   ├── page.tsx                  # Dashboard (/)
│   ├── login/ · register/        # Authentication
│   ├── transactions/             # Transaction history
│   ├── wallets/                  # Wallets & assets (net worth)
│   ├── budgets/ · bills/ · goals/# Budgets, recurring bills, savings goals
│   ├── insights/ · reports/      # Spending analysis and reports
│   ├── advisor/ · scanner/       # AI chat and receipt scanner
│   ├── profile/ · settings/      # Financial profile, categories, AI rules
│   └── api/                      # advisor, scan-receipt, auth/register, user/*
│
├── components/
│   ├── dashboard/                # Dashboard widgets
│   ├── insights/                 # Insight page sections
│   ├── transactions/ · wallets/  # Lists, filters, forms and dialogs
│   ├── budgets/ · bills/ · goals/
│   ├── advisor/ · auth/ · pwa/
│   ├── layout/
│   │   ├── AppShell.tsx          # Navigation, global add-transaction modal, `N` shortcut
│   │   ├── Sidebar.tsx           # Desktop sidebar (lg and up)
│   │   ├── MobileDock.tsx        # Bottom dock below lg
│   │   ├── MoreSheet.tsx         # Extra mobile destinations
│   │   └── FABMenu.tsx           # Floating action button
│   ├── shared/                   # Meter, MonthPicker, PageHeader, dialogs, states
│   └── ui/                       # Base UI primitives (shadcn pattern)
│
├── hooks/                        # Data-fetching React hooks
│   ├── useAccounts.ts            # Fetches accounts[], auto-refreshes on realtime
│   ├── useBudgets.ts             # Fetches budgets with spent amounts computed
│   ├── useTransactions.ts        # Fetches filtered transactions
│   ├── useDashboardMetrics.ts    # Derives DashboardMetrics from raw data
│   ├── useDailyExpenses.ts       # Fetches daily expense totals (for heatmap)
│   ├── useDailyBudgetSettings.ts # localStorage-persisted daily limit settings
│   ├── useGoals.ts               # Fetches goals[]
│   └── useAssets.ts              # Fetches assets[]
│
├── lib/
│   ├── queries.ts                # All Supabase client CRUD operations
│   ├── constants.ts              # Enums, labels, colors, category mappings
│   ├── formatters.ts             # Rupiah formatting, date helpers
│   ├── realtimeEvents.ts         # Lightweight pub/sub event bus
│   └── supabase/
│       ├── client.ts             # Browser Supabase client (singleton)
│       ├── server.ts             # Server-side Supabase client
│       └── middleware.ts         # Session refresh helper used by proxy.ts
│
├── context/
│   └── AuthContext.tsx           # Auth state provider (current user)
│
├── types/
│   └── index.ts                  # All TypeScript type definitions
│
├── public/
│   ├── manifest.json             # PWA manifest
│   └── icons/                    # App icons (192x192, 512x512, maskable)
│
├── proxy.ts                      # Next.js Proxy (auth guard)
├── tsconfig.json                 # TypeScript configuration
└── package.json                  # Dependencies
```

---

## Environment Variables

| Variable | Where | Description |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Client + Server | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Client + Server | Supabase anon/publishable key (safe for browser) |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | Admin key — only used in `/api/auth/register`. **Never expose to client.** |
| `GEMINI_API_KEY` | Server only | Google Gemini API key — only used in API routes. **Never expose to client.** |
| `ALLOW_REGISTRATION` | Server only | Set `'true'` to open `/api/auth/register`. Defaults to closed (`false`). |
| `INVITE_CODE` | Server only | Optional invite secret accepted by `/api/auth/register` when `ALLOW_REGISTRATION` is not `'true'`. |
| `NEXT_PUBLIC_USER_NAME` | Client | Display name shown in greeting (e.g. `Ray`) |

> All `NEXT_PUBLIC_*` variables are bundled into the client. The others (`GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) must remain server-side only and must never be prefixed with `NEXT_PUBLIC_`.

---

## Getting Started

### Prerequisites
- [Bun](https://bun.sh) (package manager)
- A [Supabase](https://supabase.com) project
- A [Google AI Studio](https://aistudio.google.com) API key

### 1. Clone & Install

```bash
git clone <repo-url>
cd expense-dashboard
bun install
```

### 2. Set up Environment Variables

Copy `.env.local.example` to `.env.local` (or create it) and fill in your values:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<your-project>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key>
GEMINI_API_KEY=<your-gemini-api-key>
ALLOW_REGISTRATION=false
INVITE_CODE=
NEXT_PUBLIC_USER_NAME=Ray
```

### 3. Set up Supabase Database

Run the following in the Supabase SQL Editor to create the required tables and enable real-time:

```sql
-- Enable Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE transactions;
ALTER PUBLICATION supabase_realtime ADD TABLE accounts;

```

> The base schema is captured in `backup_rayfin_20260920.sql`. Apply the files in `supabase/migrations/` on top of it, in filename order: they add the balance trigger, later tables and RLS hardening.

### 4. Run Development Server

```bash
bun dev
```

Open [http://localhost:3000](http://localhost:3000). The app redirects to `/login` if no session is found.

### 5. Build for Production

```bash
bun run build
bun start
```

### 6. Generate PWA Icons (optional)

```bash
bun run gen-icons
```

---

## Transaction Categories

| Category (ID) | Bucket | Emoji |
|---|---|---|
| Makanan & Minuman | Needs | 🍜 |
| Transportasi | Needs | 🚗 |
| Tagihan & Utilitas | Needs | 💡 |
| Kesehatan | Needs | 💊 |
| Asuransi | Needs | 🛡️ |
| Rumah Tangga | Needs | 🏠 |
| Pendidikan | Needs | 📚 |
| Cicilan | Needs | 💳 |
| Operasional | Needs | ⚙️ |
| Komitmen Keluarga | Needs | 👨‍👩‍👧 |
| Belanja | Wants | 🛍️ |
| Belanja Online | Wants | 🛒 |
| Hiburan | Wants | 🎮 |
| Olahraga | Wants | 🏋️ |
| Perawatan Diri | Wants | 💆 |
| Elektronik | Wants | 📱 |
| Pakaian | Wants | 👕 |
| Perjalanan | Wants | ✈️ |
| Hadiah & Donasi | Wants | 🎁 |
| Lifestyle & Dating | Wants | 💃 |
| Lainnya | Wants | 📦 |
| Investasi | Savings | 📈 |
| Tabungan | Savings | 🏦 |
| Pemasukan | Income | 💰 |
| Gaji | Income | 💼 |
| Freelance | Income | 💻 |
| Bisnis | Income | 🏢 |

---

*Built by Ray • November 2026*

