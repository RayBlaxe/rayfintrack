'use client'

import React, { useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Plus,
  ReceiptText,
  RefreshCw,
} from 'lucide-react'
import { RealtimeProvider } from '@/components/dashboard/RealtimeProvider'
import { BillCard } from '@/components/bills/BillCard'
import { ProviderLogo } from '@/components/bills/ProviderLogo'
import { AddBillModal } from '@/components/bills/AddBillModal'
import { EditBillModal } from '@/components/bills/EditBillModal'
import { PayBillModal } from '@/components/bills/PayBillModal'
import { getTodayJakartaDateString } from '@/components/bills/billFormHelpers'
import { useRecurringBills } from '@/hooks/useRecurringBills'
import { deleteRecurringBill } from '@/lib/queries'
import { triggerRefresh } from '@/lib/realtimeEvents'
import { BILL_PRESETS, BILL_TYPE_META, BillPreset } from '@/lib/constants'
import { formatRupiahCompact } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { BillWithMeta } from '@/types'

type BillTab = 'all' | 'week' | 'subscription' | 'debt'

const TABS: { key: BillTab; label: string }[] = [
  { key: 'all', label: 'Semua' },
  { key: 'week', label: '7 Hari' },
  { key: 'subscription', label: 'Langganan' },
  { key: 'debt', label: 'Utang & Kartu' },
]

const NOISE_TEXTURE_DATA_URI =
  "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 180 180' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.75'/%3E%3C/svg%3E\")"

type GroupKey = 'overdue' | 'week' | 'month' | 'later' | 'paused' | 'done'

interface BillGroupConfig {
  key: GroupKey
  title: string
  tone: 'rose' | 'default' | 'muted'
  collapsible?: boolean
}

const GROUP_CONFIGS: BillGroupConfig[] = [
  { key: 'overdue', title: 'Terlambat', tone: 'rose' },
  { key: 'week', title: 'Minggu Ini', tone: 'default' },
  { key: 'month', title: 'Bulan Ini', tone: 'default' },
  { key: 'later', title: 'Nanti', tone: 'default' },
  { key: 'paused', title: 'Dijeda', tone: 'muted' },
  { key: 'done', title: 'Selesai', tone: 'muted', collapsible: true },
]

function toJakartaYearMonth(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value.slice(0, 7)
  }
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) {
    return value.slice(0, 7)
  }
  return parsed.toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' }).slice(0, 7)
}

export default function BillsPage() {
  const prefersReducedMotion = useReducedMotion()
  const { bills, payments, loading, error, refetch } = useRecurringBills()

  const [tab, setTab] = useState<BillTab>('all')
  const [addOpen, setAddOpen] = useState(false)
  const [addPreset, setAddPreset] = useState<Partial<BillPreset> | null>(null)
  const [selectedBill, setSelectedBill] = useState<BillWithMeta | null>(null)
  const [payingBill, setPayingBill] = useState<BillWithMeta | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [doneExpanded, setDoneExpanded] = useState(false)

  const currentMonth = useMemo(() => getTodayJakartaDateString().slice(0, 7), [])

  const summary = useMemo(() => {
    const activeBills = bills.filter((b) => b.status === 'ACTIVE')
    const due7Bills = activeBills.filter(
      (b) => b.daysUntilDue >= 0 && b.daysUntilDue <= 7
    )
    const overdueBills = activeBills.filter((b) => b.isOverdue)

    const due7Sum = due7Bills.reduce((sum, b) => sum + b.amount, 0)
    const monthlyTotal = activeBills.reduce(
      (sum, b) => sum + b.monthlyEquivalent,
      0
    )
    const overdueSum = overdueBills.reduce((sum, b) => sum + b.amount, 0)

    const paidIdsThisMonth = new Set<string>()
    for (const p of payments) {
      if (toJakartaYearMonth(p.paid_at) === currentMonth) {
        paidIdsThisMonth.add(p.bill_id)
      }
    }
    for (const b of bills) {
      if (b.last_paid_at && toJakartaYearMonth(b.last_paid_at) === currentMonth) {
        paidIdsThisMonth.add(b.id)
      }
    }

    const thisMonthCycleBills = bills.filter(
      (b) =>
        b.status !== 'PAUSED' &&
        (paidIdsThisMonth.has(b.id) ||
          (b.status === 'ACTIVE' && b.due_date.slice(0, 7) <= currentMonth))
    )

    const paidCount = thisMonthCycleBills.filter((b) =>
      paidIdsThisMonth.has(b.id)
    ).length
    const totalCount = thisMonthCycleBills.length
    const paidPct =
      totalCount > 0 ? Math.min(100, Math.round((paidCount / totalCount) * 100)) : 0

    return {
      activeCount: activeBills.length,
      due7Count: due7Bills.length,
      due7Sum,
      monthlyTotal,
      overdueCount: overdueBills.length,
      overdueSum,
      paidCount,
      totalCount,
      paidPct,
    }
  }, [bills, payments, currentMonth])

  const filteredBills = useMemo(() => {
    switch (tab) {
      case 'week':
        return bills.filter((b) => b.status === 'ACTIVE' && b.daysUntilDue <= 7)
      case 'subscription':
        return bills.filter((b) => b.bill_type === 'SUBSCRIPTION')
      case 'debt':
        return bills.filter(
          (b) =>
            b.bill_type === 'CREDIT_CARD' ||
            b.bill_type === 'PAY_LATER' ||
            b.bill_type === 'LOAN'
        )
      case 'all':
      default:
        return bills
    }
  }, [bills, tab])

  const groupedBills = useMemo(() => {
    const buckets: Record<GroupKey, BillWithMeta[]> = {
      overdue: [],
      week: [],
      month: [],
      later: [],
      paused: [],
      done: [],
    }

    for (const bill of filteredBills) {
      if (bill.status === 'PAUSED') {
        buckets.paused.push(bill)
      } else if (bill.status === 'DONE') {
        buckets.done.push(bill)
      } else if (bill.daysUntilDue < 0) {
        buckets.overdue.push(bill)
      } else if (bill.daysUntilDue <= 7) {
        buckets.week.push(bill)
      } else if (bill.due_date.slice(0, 7) === currentMonth) {
        buckets.month.push(bill)
      } else {
        buckets.later.push(bill)
      }
    }

    return GROUP_CONFIGS.map((cfg) => {
      const items = buckets[cfg.key]
      const subtotal = items.reduce((sum, item) => sum + item.amount, 0)
      return {
        ...cfg,
        items,
        subtotal,
      }
    }).filter((group) => group.items.length > 0)
  }, [filteredBills, currentMonth])

  function openNewBill(preset?: Partial<BillPreset>) {
    setAddPreset(preset ?? null)
    setAddOpen(true)
  }

  async function handleDelete(bill: BillWithMeta) {
    if (!window.confirm(`Hapus tagihan "${bill.name}"?`)) {
      return
    }
    setDeletingId(bill.id)
    try {
      await deleteRecurringBill(bill.id)
      triggerRefresh()
      await refetch()
    } catch (err) {
      window.alert(
        err instanceof Error ? err.message : 'Gagal menghapus tagihan'
      )
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <RealtimeProvider>
      <div className="flex flex-col gap-5 pb-8">
        {/* Header */}
        <div className="px-5 pt-8 pb-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-slate-900 dark:text-slate-50 text-2xl font-black tracking-tight">
              Langganan &amp; Tagihan
            </h1>
            <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
              Semua tagihan rutin &amp; langganan dalam satu tempat
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openNewBill()}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition-all active:scale-95"
            >
              <Plus className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
              <span>Tagihan Baru</span>
            </button>
            <button
              type="button"
              onClick={() => openNewBill({ bill_type: 'SUBSCRIPTION' })}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/60 text-slate-700 dark:text-slate-200 text-xs font-bold shadow-sm transition-all active:scale-95"
            >
              <Plus className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
              <span>Langganan</span>
            </button>
          </div>
        </div>

        {/* Summary Hero */}
        <div className="mx-5 rounded-3xl p-5 sm:p-6 hero-gradient relative overflow-hidden border border-white/15 shadow-[0_18px_40px_-14px_rgba(11,59,72,0.55),inset_0_1px_0_rgba(255,255,255,0.22)] transition-all">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(75% 65% at 88% 4%, rgba(52, 211, 153, 0.22) 0%, rgba(16, 185, 129, 0.06) 45%, transparent 72%)',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(120% 95% at 50% 0%, transparent 52%, rgba(4, 15, 22, 0.42) 100%)',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.04] mix-blend-overlay"
            style={{ backgroundImage: NOISE_TEXTURE_DATA_URI }}
          />

          <div className="relative z-10 space-y-4">
            {/* Three Figures */}
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {/* 1. Jatuh tempo 7 hari */}
              <div className="min-w-0 rounded-2xl bg-black/25 backdrop-blur-xs p-3 sm:p-3.5 border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
                <p className="text-white/65 text-[10px] uppercase font-semibold tracking-[0.08em] mb-1 truncate">
                  Jatuh tempo 7 hari
                </p>
                <p className="text-amber-300 text-[13px] sm:text-base font-bold font-mono tabular-nums tracking-tight truncate">
                  {formatRupiahCompact(summary.due7Sum)}
                </p>
                <p className="text-white/60 text-[10px] font-medium mt-0.5 truncate">
                  {summary.due7Count} tagihan
                </p>
              </div>

              {/* 2. Total bulan ini */}
              <div className="min-w-0 rounded-2xl bg-black/25 backdrop-blur-xs p-3 sm:p-3.5 border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
                <p className="text-white/65 text-[10px] uppercase font-semibold tracking-[0.08em] mb-1 truncate">
                  Total bulan ini
                </p>
                <motion.p
                  className="text-white text-[13px] sm:text-base font-bold font-mono tabular-nums tracking-tight truncate"
                  initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
                  animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                  transition={{ duration: 0.3 }}
                >
                  {formatRupiahCompact(summary.monthlyTotal)}
                </motion.p>
                <p className="text-white/60 text-[10px] font-medium mt-0.5 truncate">
                  {summary.activeCount} aktif
                </p>
              </div>

              {/* 3. Terlambat */}
              <div
                className={cn(
                  'min-w-0 rounded-2xl backdrop-blur-xs p-3 sm:p-3.5 border shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]',
                  summary.overdueCount > 0
                    ? 'bg-rose-950/45 border-rose-400/35'
                    : 'bg-black/25 border-white/10'
                )}
              >
                <p
                  className={cn(
                    'text-[10px] uppercase font-semibold tracking-[0.08em] mb-1 truncate',
                    summary.overdueCount > 0 ? 'text-rose-200' : 'text-white/65'
                  )}
                >
                  Terlambat
                </p>
                <p
                  className={cn(
                    'text-[13px] sm:text-base font-bold font-mono tabular-nums tracking-tight truncate',
                    summary.overdueCount > 0 ? 'text-rose-300' : 'text-white/80'
                  )}
                >
                  {formatRupiahCompact(summary.overdueSum)}
                </p>
                <p
                  className={cn(
                    'text-[10px] font-medium mt-0.5 truncate',
                    summary.overdueCount > 0 ? 'text-rose-200/90' : 'text-white/60'
                  )}
                >
                  {summary.overdueCount} tagihan
                </p>
              </div>
            </div>

            {/* Thin Payment Progress Bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-white/75 font-medium">
                  Sudah dibayar bulan ini:{' '}
                  <span className="font-bold font-mono tabular-nums text-white">
                    {summary.paidCount} dari {summary.totalCount}
                  </span>
                </span>
                <span className="font-mono tabular-nums font-bold text-emerald-300">
                  {summary.paidPct}%
                </span>
              </div>
              <div
                role="progressbar"
                aria-valuenow={summary.paidPct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`Sudah dibayar bulan ini: ${summary.paidCount} dari ${summary.totalCount}`}
                className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden"
              >
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${summary.paidPct}%` }}
                  transition={{ duration: 0.45, ease: 'easeOut' }}
                  className="h-full rounded-full bg-emerald-400"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Tab Chips */}
        <div className="px-5 flex gap-2 overflow-x-auto scrollbar-hide">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              aria-pressed={tab === t.key}
              className={cn(
                'px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider whitespace-nowrap transition-all flex-shrink-0',
                tab === t.key
                  ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950 shadow-sm'
                  : 'bg-white dark:bg-slate-900/80 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Error state */}
        {error && (
          <div className="mx-5 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300 text-xs font-semibold">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={refetch}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shrink-0"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Coba lagi</span>
            </button>
          </div>
        )}

        {/* Content Area */}
        <div className="px-5 flex flex-col gap-4">
          {loading ? (
            <div className="space-y-4">
              {[1, 2].map((section) => (
                <div
                  key={section}
                  className="bg-white dark:bg-[#111827] rounded-3xl border border-slate-200/90 dark:border-slate-800/90 p-4 space-y-3"
                >
                  <div className="h-5 w-36 rounded-lg bg-slate-200 dark:bg-slate-800 animate-pulse" />
                  <div className="h-16 rounded-2xl bg-slate-100 dark:bg-slate-800/70 animate-pulse" />
                  <div className="h-16 rounded-2xl bg-slate-100 dark:bg-slate-800/70 animate-pulse" />
                </div>
              ))}
            </div>
          ) : bills.length === 0 ? (
            /* Empty state with BILL_PRESETS quick-add chips */
            <div className="bg-white dark:bg-[#111827] rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 p-6 sm:p-8 shadow-sm dark:shadow-none space-y-6">
              <div className="text-center max-w-md mx-auto space-y-2">
                <div className="mx-auto h-12 w-12 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <ReceiptText className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="text-slate-900 dark:text-slate-100 text-base font-bold">
                  Belum ada tagihan atau langganan
                </h2>
                <p className="text-slate-500 dark:text-slate-400 text-xs leading-relaxed">
                  Mulai catat tagihan listrik, internet, cicilan, atau langganan streaming agar jatuh tempo selalu terpantau.
                </p>
              </div>

              <div className="space-y-2.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-center">
                  Tambah Cepat dari Layanan Populer
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {BILL_PRESETS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => openNewBill(preset)}
                      className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/60 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/30 transition-all active:scale-95"
                    >
                      <ProviderLogo
                        provider={preset.provider}
                        label={preset.name}
                        size="sm"
                      />
                      <div className="text-left">
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-100 leading-tight">
                          {preset.name}
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
                          {BILL_TYPE_META[preset.bill_type].label}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="text-center">
                <button
                  type="button"
                  onClick={() => openNewBill()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 text-xs font-bold shadow transition-all"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Buat Tagihan Kustom</span>
                </button>
              </div>
            </div>
          ) : groupedBills.length === 0 ? (
            <div className="bg-white dark:bg-[#111827] rounded-3xl border border-slate-200 dark:border-slate-800 p-8 text-center space-y-3">
              <p className="text-slate-700 dark:text-slate-300 text-sm font-semibold">
                Tidak ada tagihan di kategori ini
              </p>
              <button
                type="button"
                onClick={() => setTab('all')}
                className="inline-flex items-center px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors"
              >
                Lihat Semua Tagihan
              </button>
            </div>
          ) : (
            groupedBills.map((group) => {
              const isCollapsed = group.collapsible && !doneExpanded
              return (
                <section
                  key={group.key}
                  className={cn(
                    'bg-white dark:bg-[#111827] rounded-3xl border shadow-[0_1px_3px_rgba(15,23,42,0.04)] dark:shadow-none overflow-hidden transition-colors',
                    group.tone === 'rose'
                      ? 'border-rose-200/90 dark:border-rose-900/60'
                      : 'border-slate-200/90 dark:border-slate-800/90'
                  )}
                >
                  {group.collapsible ? (
                    <button
                      type="button"
                      onClick={() => setDoneExpanded((prev) => !prev)}
                      aria-expanded={doneExpanded}
                      className="w-full px-5 py-3.5 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/40 flex items-center justify-between gap-3 text-left hover:bg-slate-100/70 dark:hover:bg-slate-900/70 transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {doneExpanded ? (
                          <ChevronDown
                            className="h-4 w-4 text-slate-500 shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <ChevronRight
                            className="h-4 w-4 text-slate-500 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <h2 className="text-slate-900 dark:text-slate-50 font-bold text-sm tracking-tight">
                          {group.title}
                        </h2>
                        <span className="text-[11px] font-semibold font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {group.items.length}
                        </span>
                      </div>
                      <span className="text-xs font-bold font-mono tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                        {formatRupiahCompact(group.subtotal)}
                      </span>
                    </button>
                  ) : (
                    <div
                      className={cn(
                        'px-5 py-3.5 border-b flex items-center justify-between gap-3',
                        group.tone === 'rose'
                          ? 'border-rose-100 dark:border-rose-900/40 bg-rose-50/70 dark:bg-rose-950/25'
                          : 'border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/40'
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {group.tone === 'rose' && (
                          <span
                            className="h-2 w-2 rounded-full bg-rose-500 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <h2
                          className={cn(
                            'font-bold text-sm tracking-tight',
                            group.tone === 'rose'
                              ? 'text-rose-700 dark:text-rose-300'
                              : 'text-slate-900 dark:text-slate-50'
                          )}
                        >
                          {group.title}
                        </h2>
                        <span
                          className={cn(
                            'text-[11px] font-semibold font-mono tabular-nums',
                            group.tone === 'rose'
                              ? 'text-rose-600/80 dark:text-rose-300/80'
                              : 'text-slate-500 dark:text-slate-400'
                          )}
                        >
                          {group.items.length}
                        </span>
                      </div>
                      <span
                        className={cn(
                          'text-xs font-bold font-mono tabular-nums shrink-0',
                          group.tone === 'rose'
                            ? 'text-rose-700 dark:text-rose-300'
                            : 'text-slate-600 dark:text-slate-300'
                        )}
                      >
                        {formatRupiahCompact(group.subtotal)}
                      </span>
                    </div>
                  )}

                  {!isCollapsed && (
                    <div className="p-3.5 sm:p-4 space-y-2.5">
                      {group.items.map((bill) => (
                        <BillCard
                          key={bill.id}
                          bill={bill}
                          onPay={setPayingBill}
                          onEdit={setSelectedBill}
                          onDelete={handleDelete}
                          deleting={deletingId === bill.id}
                        />
                      ))}
                    </div>
                  )}
                </section>
              )
            })
          )}
        </div>
      </div>

      {/* Add Bill Modal */}
      <AddBillModal
        open={addOpen}
        onClose={() => {
          setAddOpen(false)
          setAddPreset(null)
        }}
        onCreated={refetch}
        initialPreset={addPreset}
      />

      {/* Edit Bill Modal */}
      <EditBillModal
        bill={selectedBill}
        open={Boolean(selectedBill)}
        onClose={() => setSelectedBill(null)}
        onSaved={refetch}
      />

      {/* Pay Bill Modal */}
      <PayBillModal
        bill={payingBill}
        open={Boolean(payingBill)}
        onClose={() => setPayingBill(null)}
        onPaid={refetch}
      />
    </RealtimeProvider>
  )
}
