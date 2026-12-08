# PRD — RayFin v2.0: Security, Data Integrity & Agentic AI Upgrade

> Dokumen kerja untuk agen koding. Bagian "CURRENT STATE (verified)" ditulis oleh orkestrator setelah audit repo —
> **selalu percaya CURRENT STATE, bukan asumsi PRD**, lalu audit ulang sendiri sebelum menulis kode.

## 0. Stack & aturan eksekusi
- Next.js 16 (App Router), React 19, TS strict, Tailwind v4, Bun, Framer Motion, Radix/shadcn, Supabase (`@supabase/ssr`).
- AI: `@google/genai` (`app/api/advisor/route.ts` memakai `gemini-3.8-flash` dengan fallback `gemini-3.5-flash-lite`).
- Jangan mengubah design token, layout PWA dark-mode-first, dan safe-area mobile.
- Jangan merusak kompatibilitas Telegram bot terhadap skema `transactions`, `accounts`, `budgets`.
- Semua perubahan DB = file SQL idempotent di `supabase/migrations/` + RLS lengkap (`auth.uid() = user_id`).
- Setiap fase ditutup dengan `bunx tsc --noEmit` dan `bun run build` bersih (`bun run lint` rusak: Next 16 menghapus `next lint`).

## 1. CURRENT STATE (verified 2026-12-08)

| Area | Kondisi riil |
|---|---|
| `app/api/scan-receipt/route.ts` | Tanpa cek sesi/user, tanpa validasi MIME & ukuran file |
| `app/api/auth/register/route.ts` | Terbuka; memakai service-role `admin.createUser` |
| Saldo akun | Sudah dijaga trigger `trg_sync_account_balance` pada `public.transactions` (INSERT/UPDATE/DELETE). **Tidak ada** panggilan `mutate_balance` manual dari klien |
| `lib/queries.ts` | Sudah punya `insertClientTransaction`, `updateTransaction`, `deleteTransactionWithSnapshot`, `restoreTransaction` |
| `components/transactions/EditTransactionModal.tsx` | Sudah ada (edit transaksi) |
| `components/dashboard/RecentTransactions.tsx` | Sudah ada hapus + undo (snapshot) |
| `/budgets` | Sudah ada `AddBudgetModal` + `EditBudgetModal`; **belum** ada "Salin dari Bulan Lalu" |
| `recurring_bills` | **SUDAH ADA** (migration `20261208_recurring_bills.sql`) dengan kolom `name, provider, bill_type, amount, cycle, due_date, reminder_days_before, autopay, source_account, status, notes, last_paid_at, last_paid_amount` + tabel `bill_payments` (riwayat) + RLS + hook `hooks/useRecurringBills.ts` + helper `markBillPaid()`. UI `/bills` menyusul di fase yang sama |
| `lib/formatters.ts` | Belum ada `sanitizeTransactionDate` |
| Net worth | `hooks/useDashboardMetrics.ts` menjumlahkan SEMUA `assets.value` tanpa memfilter `account_id IS NOT NULL` → potensi double-count |
| `lib/realtimeEvents.ts` | Pub/sub global, `triggerRefresh()` tanpa topik (semua hook refetch) |

### Aturan adaptasi wajib
1. **Jangan membuat tabel `recurring_bills` kedua atau me-rename kolomnya.** Skema riil lebih kaya dari PRD:
   `last_paid_month` → diganti `bill_payments` + `last_paid_at`; `is_active` → `status ('ACTIVE'|'PAUSED'|'DONE')`;
   `due_day` → `due_date` (tanggal penuh, mendukung siklus mingguan/tahunan). Sesuaikan PRD ke skema ini.
2. **Jangan menambah RPC yang memutasi saldo selama trigger `trg_sync_account_balance` masih aktif** — itu double-count.
   Kalau RPC atomik dipakai, trigger WAJIB di-drop dalam migration yang sama dan semua jalur tulis (termasuk Telegram bot
   dan `bill_payments` → transaksi) harus lewat RPC.
3. Transaksi edit/delete dan budget CRUD sudah ada: tugasnya menutup gap, bukan membangun ulang.

## 2. Phase 1 — Security hardening & data integrity (P0)
1. **`POST /api/scan-receipt`**: wajib sesi Supabase valid (`lib/supabase/server.ts`) → `401`; validasi MIME
   (`image/jpeg|png|webp|heic`) → `400`, ukuran `<= 5MB` → `413`.
2. **`POST /api/auth/register`**: guard `ALLOW_REGISTRATION` (default `false`) atau `INVITE_CODE`; `403` bila ditolak.
   Update `.env.local.example` + `README.md`.
3. **Atomic writes**: pilih SATU strategi dan dokumentasikan di komentar migration —
   (a) pertahankan trigger dan cukup rapikan jalur tulis, atau (b) RPC `create_transaction_atomic`,
   `update_transaction_atomic`, `delete_transaction_atomic` + DROP trigger + migrasi semua pemanggil.
   Jangan pernah keduanya aktif bersamaan.
4. **Net worth**: `useDashboardMetrics.ts` dan `/wallets` menghitung
   `liquidCash + investmentsFixedAssets - ccDebt`, dengan aset `account_id IS NOT NULL` dikecualikan dari penjumlahan.
5. **Date guard**: `sanitizeTransactionDate(rawDate, todayWib)` di `lib/formatters.ts`; tolak format invalid,
   > 365 hari ke belakang, > 7 hari ke depan; fallback `todayWib`. Pakai di `app/api/advisor/route.ts` dan `scan-receipt`.

## 3. Phase 2 — CRUD lanjutan, budget in-app, tagihan rutin (P1)
1. Edit & delete transaksi: lengkapi dari UI yang sudah ada (tap row → modal, konfirmasi hapus, saldo terkoreksi).
2. Budget: tombol **"Salin dari Bulan Lalu"** (clone semua row `month - 1` → bulan aktif, skip duplikat kategori).
3. Recurring bills: pakai skema riil (`recurring_bills` + `bill_payments`). Sediakan "Tagihan Rutin Bulan Ini"
   dengan **"Tandai Lunas"** (memanggil `markBillPaid`), dan **true safe-to-spend**:
   `unpaidBillsThisMonth = Σ amount tagihan ACTIVE yang belum dibayar pada bulan berjalan`;
   `trueSafeToSpendDaily = max(budgetRemaining − unpaidBillsThisMonth, 0) / max(daysRemaining, 1)`.
   `HeroCard` menampilkan subteks "sudah dikurangi tagihan X" bila `unpaidBillsThisMonth > 0`.

## 4. Phase 3 — RayFin AI v2 (P1)
1. **Persistent chat**: tabel `advisor_sessions` (id, user_id, title, created_at, updated_at) dan
   `advisor_messages` (id, session_id FK, user_id, role, content, metadata jsonb, created_at) + RLS.
   `AdvisorChat.tsx` load sesi terakhir, simpan tiap pesan, "Chat Baru", ganti sesi.
2. **Gemini function calling** (read-only, scoped `auth.uid()`), maksimal 3 turn tool-call per request:
   `query_transactions`, `compare_months`, `get_goals_and_assets`, `get_spending_anomalies`.
   System prompt: zero-hallucination — wajib panggil tool sebelum menjawab pertanyaan analitis.
3. **Multi-draft**: response `drafts: TransactionDraft[]`; `TransactionDraftCard.tsx` inline-editable
   (amount, category, source_account, flow_type, transaction_date, description); status `saved` dipersist ke
   `advisor_messages.metadata`.

## 5. Phase 4 — Scanner UX, scoped realtime, analytics (P2)
1. Scanner: field hasil OCR bisa diedit sebelum simpan, tombol "Ulangi Foto", error jelas saat confidence `LOW`.
2. `triggerRefresh(topic)` dengan topik `'transactions'|'accounts'|'budgets'|'goals'|'assets'|'all'`;
   `RealtimeProvider.tsx` + hook terkait hanya refetch yang terdampak.
3. Analytics: grafik MoM cashflow 6 bulan (Recharts) + tombol **Export CSV** transaksi terfilter di `/transactions`.

## 6. Workflow
Urut: Phase 1 → 2 → 3 → 4. Untuk tiap fase: audit file → migration → backend/hooks → UI →
`bunx tsc --noEmit` + `bun run build` hijau → laporan singkat (file, keputusan, hasil verifikasi).