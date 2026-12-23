@AGENTS.md

# RayFin — Project Development Guidelines

## 1. Project Context

Existing Next.js app — do not rebuild it from scratch.
Before changing anything: inspect `package.json`, `app/` routes, `components/`, `lib/`, `app/globals.css`.
This project uses Next.js 16 App Router, React 19, Tailwind CSS v4, shadcn/ui (`components/ui`), Supabase (auth + Postgres + RLS), Recharts, framer-motion, Bun. Read `AGENTS.md` and the matching guide in `node_modules/next/dist/docs/` before using Next APIs — this Next version has breaking changes.

## 2. Design Direction

Target: **Modern SaaS / Premium Fintech Dashboard** — Linear for structure, Stripe for data presentation, Vercel for restraint, Raycast for interaction detail.

Characteristics:
- Clean, sophisticated, professional; strong visual hierarchy.
- Consistent spacing and typography; restrained, purposeful color.
- Subtle borders, surfaces and shadows — depth from contrast, not decoration.
- Smooth but restrained motion.
- Responsive across mobile (390px), tablet and desktop (1440px).

Avoid: generic AI dashboard aesthetics, heavy gradients/glassmorphism, cards-inside-cards, random colors, inconsistent spacing, oversized headings, decorative clutter.

## 3. Design System

- Reuse existing tokens in `app/globals.css` (`--background`, `--card`, `--foreground`, `--muted-foreground`, `--primary`, `--border`, `--radius`, lime accent, expense pink). Both light and dark themes must work — no hardcoded hex values in components.
- Typography: Inter (already loaded); keep a clear scale (page title / section / body / caption) and tabular numbers for rupiah amounts.
- Spacing: 4px base; card padding consistent; page gutters owned by the layout container (`px-5`), not by individual cards.
- Radius: use `--radius*` tokens. Elevation: subtle 1px borders + minimal shadow.
- Currency is always formatted with `formatRupiah` from `lib/formatters.ts` (never inline `Intl`).
- Iconography: existing icon set (lucide) only.

## 4. Component Architecture

- Shared primitives live in `components/ui` (shadcn/ui). Compose pages from them; do not introduce a second UI library without justification.
- Reusable patterns: AppShell sidebar/dock, page headers, KPI/hero cards, data tables, charts, filter/search bars, dialogs/modals, forms, empty/loading/error states.
- `components/layout/AppShell.tsx` owns navigation, the global `AddTransactionModal` and the `N` shortcut. Do not mount duplicates in pages.
- Avoid unnecessary abstractions; prefer editing an existing component over cloning it.

## 5. Engineering Rules

- Preserve existing functionality and backend contracts. Do not change API routes or DB schema unless the task explicitly requires it.
- Single source of truth for numbers: reuse `compute503020`, `resolveExpenseBucket`, `useHistoricalMonthlyExpense(3)`, `isDebtAccountName` — never re-derive 50/30/20 or runway locally.
- Wallet instrument type comes from `getBankTheme(account_name).type`; match specific brands before generic ones (e.g. OCTO before CIMB).
- Balances are owned by the `trg_sync_account_balance` trigger on `transactions` — never write `current_balance` to correct a number, let the ledger do it.
- Keep TypeScript types; no `any` unless already present.
- Do not install new dependencies without justification.

## 6. Quality Assurance

After implementation:
- `./node_modules/.bin/tsc -p tsconfig.json --noEmit`
- `bun run build`
- Inspect the running app in a browser (desktop 1280/1440, mobile 390) for layout, console errors, interactions.
- Do not claim completion until verification has run. Report changed files and anything still open.
