'use client'

import { useState, useMemo, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import { ShieldCheck, AlertTriangle, PieChart, TrendingUp, Wallet, ArrowUpRight, ArrowDownRight } from 'lucide-react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { RealtimeProvider } from '@/components/dashboard/RealtimeProvider'
import { Header } from '@/components/layout/Header'
import { MonthPicker } from '@/components/shared/MonthPicker'
import { ErrorBanner } from '@/components/shared/StateFeedback'
import { Skeleton } from '@/components/ui/skeleton'
import { useTransactions } from '@/hooks/useTransactions'
import { useAccounts } from '@/hooks/useAccounts'
import { useBudgets } from '@/hooks/useBudgets'
import { useCategories } from '@/hooks/useCategories'
import { useUserSettings } from '@/hooks/useUserSettings'
import { useHistoricalMonthlyExpense } from '@/hooks/useHistoricalMonthlyExpense'
import {
  formatRupiah,
  formatRupiahCompact,
  getMonthYearKey,
  getStartOfMonth,
  getEndOfMonth,
} from '@/lib/formatters'
import { CATEGORY_EMOJI, CATEGORY_COLORS } from '@/lib/constants'
import { isDebtAccountName } from '@/lib/bankThemes'
import { fetchTransactions } from '@/lib/queries'
import { subscribeToRefresh } from '@/lib/realtimeEvents'
import { resolveExpenseBucket, type CategoryBucket } from '@/lib/categoryBuckets'
import { compute503020, resolveCustomBaseline } from '@/lib/financialEngine'
import { Transaction } from '@/types'

interface CashflowPoint {
  key: string
  label: string
  pemasukan: number
  pengeluaran: number
}

function CashflowTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: Array<{ dataKey?: string; value?: number }>
  label?: string
}) {
  if (!active || !payload?.length) return null
  const pemasukan = Number(payload.find((p) => p.dataKey === 'pemasukan')?.value ?? 0)
  const pengeluaran = Number(payload.find((p) => p.dataKey === 'pengeluaran')?.value ?? 0)

  return (
    <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl p-3 text-xs space-y-1.5">
      <p className="font-bold text-slate-900 dark:text-slate-100">{label}</p>
      <div className="flex items-center justify-between gap-4">
        <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          Pemasukan
        </span>
        <span className="tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
          {formatRupiah(pemasukan)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
          <span className="h-2 w-2 rounded-full bg-rose-500" />
          Pengeluaran
        </span>
        <span className="tabular-nums font-bold text-rose-600 dark:text-rose-400">
          {formatRupiah(pengeluaran)}
        </span>
      </div>
    </div>
  )
}

function MetricCardSkeleton({ label }: { label: string }) {
  return (
    <div
      aria-busy="true"
      aria-label={label}
      className="p-5 rounded-3xl bg-card border border-border shadow-sm space-y-2"
    >
      <Skeleton className="h-3.5 w-36" />
      <Skeleton className="h-8 w-40" />
      <Skeleton className="h-3.5 w-52 max-w-full" />
    </div>
  )
}

export default function InsightsPage() {
  const [date, setDate] = useState(new Date())
  const {
    transactions,
    monthPending: txPending,
    error: txError,
    refetch: refetchTransactions,
  } = useTransactions({ date, limit: 5000 })
  const {
    accounts,
    loading: accLoading,
    error: accError,
    refetch: refetchAccounts,
  } = useAccounts()
  const { budgets, loading: budgetsLoading } = useBudgets(date)
  const { categories } = useCategories()
  const { settings: userSettings } = useUserSettings()
  const {
    avgMonthlyExpense: historicalAvgExpense,
    hasHistory: hasExpenseHistory,
    monthsWithData: historicalMonthsWithData,
    loading: historyLoading,
  } = useHistoricalMonthlyExpense(3)
  const loadError = txError || accError

  // 6-month cashflow ending this month
  const [cashflowTx, setCashflowTx] = useState<Transaction[]>([])
  const [cashflowLoading, setCashflowLoading] = useState(true)

  const sixMonthRange = useMemo(() => {
    const now = new Date()
    const months = Array.from({ length: 6 }, (_, idx) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - idx), 1)
      return {
        key: getMonthYearKey(d),
        label: d.toLocaleDateString('id-ID', { month: 'short', timeZone: 'Asia/Jakarta' }),
        date: d,
      }
    })
    return {
      months,
      startDate: getStartOfMonth(months[0].date),
      endDate: getEndOfMonth(months[months.length - 1].date),
    }
  }, [])

  const loadCashflow = useCallback(async () => {
    try {
      const data = await fetchTransactions(sixMonthRange.startDate, sixMonthRange.endDate)
      setCashflowTx(data)
    } catch {
      // keep previous cashflow state on transient error
    } finally {
      setCashflowLoading(false)
    }
  }, [sixMonthRange.startDate, sixMonthRange.endDate])

  useEffect(() => {
    loadCashflow()
    const unsub = subscribeToRefresh(loadCashflow, ['transactions'])
    return unsub
  }, [loadCashflow])

  const cashflowData = useMemo<CashflowPoint[]>(() => {
    const buckets = new Map<string, CashflowPoint>()
    for (const m of sixMonthRange.months) {
      buckets.set(m.key, { key: m.key, label: m.label, pemasukan: 0, pengeluaran: 0 })
    }
    for (const tx of cashflowTx) {
      const key = tx.transaction_date.slice(0, 7)
      const bucket = buckets.get(key)
      if (!bucket) continue
      if (tx.flow_type === 'INCOME') {
        bucket.pemasukan += Number(tx.amount)
      } else if (tx.flow_type === 'EXPENSE') {
        bucket.pengeluaran += Number(tx.amount)
      }
    }
    return Array.from(buckets.values())
  }, [sixMonthRange.months, cashflowTx])

  const hasCashflowData = useMemo(
    () => cashflowData.some((d) => d.pemasukan > 0 || d.pengeluaran > 0),
    [cashflowData]
  )

  // 1. Kas Likuid & Runway
  const totalLiquidCash = useMemo(() => {
    return accounts
      .filter((a) => !isDebtAccountName(a.account_name))
      .reduce((s, a) => s + a.current_balance, 0)
  }, [accounts])

  // 2. Spending per Post / Kategori
  const categorySpendingList = useMemo(() => {
    const map: Record<string, number> = {}
    for (const t of transactions) {
      if (t.flow_type === 'EXPENSE') {
        map[t.category] = (map[t.category] || 0) + t.amount
      }
    }

    const list = Object.entries(map).map(([category, amount]) => ({
      category,
      amount,
      color: CATEGORY_COLORS[category] || '#10B981',
      emoji: CATEGORY_EMOJI[category] || '📦',
    }))

    return list.sort((a, b) => b.amount - a.amount)
  }, [transactions])

  const totalExpense = useMemo(() => {
    return categorySpendingList.reduce((s, c) => s + c.amount, 0)
  }, [categorySpendingList])

  const totalIncome = useMemo(() => {
    return transactions
      .filter((t) => t.flow_type === 'INCOME')
      .reduce((s, t) => s + t.amount, 0)
  }, [transactions])

  const maxCategoryAmount = useMemo(() => {
    return Math.max(...categorySpendingList.map((c) => c.amount), 1)
  }, [categorySpendingList])

  // 3. 50/30/20 Rule Breakdown — same math as Dashboard/Profile:
  // resolveExpenseBucket for category → bucket + compute503020 for the
  // effective baseline and surplus-aware savings allocation.
  const expenseOnly = useMemo(
    () => transactions.filter((t) => t.flow_type === 'EXPENSE'),
    [transactions]
  )
  const bucketMap = useMemo<Map<string, CategoryBucket>>(
    () => new Map(categories.map((c) => [c.name, c.budget_bucket as CategoryBucket])),
    [categories]
  )
  const needsTotal = useMemo(
    () =>
      expenseOnly
        .filter((t) => resolveExpenseBucket(t.category, bucketMap) === 'needs')
        .reduce((s, t) => s + t.amount, 0),
    [expenseOnly, bucketMap]
  )
  const wantsTotal = useMemo(
    () =>
      expenseOnly
        .filter((t) => resolveExpenseBucket(t.category, bucketMap) === 'wants')
        .reduce((s, t) => s + t.amount, 0),
    [expenseOnly, bucketMap]
  )
  const savingsSpentTotal = useMemo(
    () =>
      expenseOnly
        .filter((t) => resolveExpenseBucket(t.category, bucketMap) === 'savings')
        .reduce((s, t) => s + t.amount, 0),
    [expenseOnly, bucketMap]
  )

  const totalBudgetThisMonth = useMemo(
    () => budgets.reduce((sum, b) => sum + b.limit_amount, 0),
    [budgets]
  )

  const daysInMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  const isCurrentMonth = useMemo(() => {
    const now = new Date()
    return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth()
  }, [date])
  const customBaseline = resolveCustomBaseline(userSettings.custom_baseline)

  const budget503020 = useMemo(() => {
    return compute503020(
      needsTotal,
      wantsTotal,
      totalBudgetThisMonth,
      totalIncome,
      isCurrentMonth ? date.getDate() : daysInMonth,
      daysInMonth,
      customBaseline,
      savingsSpentTotal
    )
  }, [
    needsTotal,
    wantsTotal,
    savingsSpentTotal,
    totalBudgetThisMonth,
    totalIncome,
    isCurrentMonth,
    date,
    daysInMonth,
    customBaseline,
  ])

  const ratios = {
    needsAmount: budget503020.needsAmount,
    wantsAmount: budget503020.wantsAmount,
    savingsAmount: budget503020.savingsAmount,
    needsPct: Math.round(budget503020.needsPctOfBaseline),
    wantsPct: Math.round(budget503020.wantsPctOfBaseline),
    savingsPct: Math.round(budget503020.savingsPctOfBaseline),
  }

  // 4. Emergency Runway — same source as Dompet & Profil: average of the last
  // 3 complete months (useHistoricalMonthlyExpense), never the partial month.
  const runway = useMemo(() => {
    const avgMonthlyExpense = hasExpenseHistory ? historicalAvgExpense : 0
    const months = avgMonthlyExpense > 0 ? totalLiquidCash / avgMonthlyExpense : null
    return { months, avgMonthlyExpense, monthsWithData: historicalMonthsWithData }
  }, [hasExpenseHistory, historicalAvgExpense, historicalMonthsWithData, totalLiquidCash])

  const runwayMonths = runway.months === null ? null : runway.months.toFixed(1)
  const runwayStatus =
    runway.months === null
      ? { label: 'BUTUH DATA HISTORIS', color: 'text-slate-500 dark:text-slate-400 bg-slate-500/10 border-slate-500/30' }
      : runway.months >= 6
      ? { label: 'SANGAT AMAN', color: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/30' }
      : runway.months >= 3
      ? { label: 'CUKUP', color: 'text-amber-500 bg-amber-500/10 border-amber-500/30' }
      : { label: 'WASPADA', color: 'text-rose-500 bg-rose-500/10 border-rose-500/30' }

  // 5. Top category & anomaly
  const topCategory = categorySpendingList[0]

  const allocationPending = txPending || budgetsLoading

  return (
    <RealtimeProvider>
      <Header date={date} onDateChange={setDate} title="Financial Insights" />

      <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-6 pb-24">
        {/* Header Desktop */}
        <div className="hidden md:flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-black text-slate-900 dark:text-slate-50 tracking-tight">Financial Insights</h1>
            <p className="text-slate-500 dark:text-slate-400 text-sm mt-0.5">Analisis pos pengeluaran, rasio 50/30/20, & ketahanan dana</p>
          </div>
          <MonthPicker date={date} onChange={setDate} />
        </div>

        {loadError && (
          <ErrorBanner
            message={loadError}
            onRetry={() => {
              refetchTransactions()
              refetchAccounts()
            }}
          />
        )}

        {/* Top Metric Cards (Runway & Anomali) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Runway */}
          {accLoading || historyLoading ? (
            <MetricCardSkeleton label="Memuat emergency runway" />
          ) : (
          <div className="p-5 rounded-3xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Emergency Runway</span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${runwayStatus.color}`}>
                  {runwayStatus.label}
                </span>
              </div>
              <div
                className={`text-3xl font-black tabular-nums ${
                  runwayMonths === null
                    ? 'text-slate-400 dark:text-slate-500 text-xl'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {runwayMonths === null ? 'Butuh data historis' : `${runwayMonths} Bulan`}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {runwayMonths === null
                  ? `Kas likuid ${formatRupiah(totalLiquidCash)} · butuh minimal 1 bulan penuh pengeluaran`
                  : `Berdasarkan kas likuid ${formatRupiah(totalLiquidCash)} · rata-rata ${formatRupiah(runway.avgMonthlyExpense)}/bln (${runway.monthsWithData} bln)`}
              </p>
            </div>
            <div className="h-12 w-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center">
              <ShieldCheck className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            </div>
          </div>
          )}

          {/* Top Expense Category */}
          {txPending ? (
            <MetricCardSkeleton label="Memuat pos pengeluaran terbesar" />
          ) : (
          <div className="p-5 rounded-3xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Pos Pengeluaran Terbesar</span>
              <div className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1 flex items-center gap-1.5">
                {topCategory ? (
                  <>
                    <span>{topCategory.emoji}</span>
                    <span>{topCategory.category}</span>
                  </>
                ) : (
                  <span>Belum ada belanja</span>
                )}
              </div>
              <p className="text-xs tabular-nums font-semibold text-rose-600 dark:text-rose-400 mt-1">
                {topCategory ? `${formatRupiah(topCategory.amount)} (${Math.round((topCategory.amount / (totalExpense || 1)) * 100)}% dari total)` : 'Belum ada pengeluaran'}
              </p>
            </div>
            <div className="h-12 w-12 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex items-center justify-center">
              <AlertTriangle className="w-6 h-6 text-rose-600 dark:text-rose-400" />
            </div>
          </div>
          )}
        </div>

        {/* Cashflow 6 Bulan */}
        <section className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Cashflow 6 Bulan</span>
            </h2>
            <div className="flex items-center gap-4 text-xs font-semibold text-slate-600 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                Pemasukan
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                Pengeluaran
              </span>
            </div>
          </div>

          {cashflowLoading ? (
            <div className="h-[240px] rounded-2xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
          ) : !hasCashflowData ? (
            <div className="h-[240px] flex items-center justify-center text-slate-400 text-sm">
              Belum ada data pemasukan atau pengeluaran dalam 6 bulan terakhir.
            </div>
          ) : (
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={cashflowData}
                  margin={{ top: 8, right: 8, left: -8, bottom: 0 }}
                  barGap={4}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#94a3b8"
                    strokeOpacity={0.2}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v: number) => (v === 0 ? '' : formatRupiahCompact(v))}
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    axisLine={false}
                    tickLine={false}
                    width={68}
                  />
                  <Tooltip
                    content={<CashflowTooltip />}
                    cursor={{ fill: 'rgba(148, 163, 184, 0.1)' }}
                  />
                  <Bar
                    dataKey="pemasukan"
                    name="Pemasukan"
                    fill="#10b981"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={24}
                  />
                  <Bar
                    dataKey="pengeluaran"
                    name="Pengeluaran"
                    fill="#f43f5e"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={24}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Grafik Batang Pos Pengeluaran (Post Graph) */}
        <section className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
              <PieChart className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Distribusi Pos Pengeluaran (Post Graph)</span>
            </h2>
            <span className="text-xs tabular-nums font-bold text-slate-500 dark:text-slate-400">
              {txPending ? <Skeleton className="h-4 w-28" /> : `Total: ${formatRupiah(totalExpense)}`}
            </span>
          </div>

          {txPending ? (
            <div className="space-y-4 pt-1" aria-busy="true" aria-label="Memuat pos pengeluaran">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="space-y-1.5">
                  <div className="flex justify-between">
                    <Skeleton className="h-4 w-36" />
                    <Skeleton className="h-4 w-24" />
                  </div>
                  <Skeleton className="h-3 w-full rounded-full" />
                </div>
              ))}
            </div>
          ) : categorySpendingList.length === 0 ? (
            <div className="py-10 text-center text-slate-400 text-sm">
              Belum ada catatan pengeluaran pada periode ini.
            </div>
          ) : (
            <div className="space-y-4 pt-1">
              {categorySpendingList.map((item, idx) => {
                const widthPct = Math.max(Math.round((item.amount / maxCategoryAmount) * 100), 4)
                const sharePct = Math.round((item.amount / (totalExpense || 1)) * 100)

                return (
                  <motion.div
                    key={item.category}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.03 }}
                    className="space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <div className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[200px] sm:max-w-none">
                        <span>{item.emoji}</span>
                        <span>{item.category}</span>
                      </div>
                      <div className="flex items-center gap-2.5 tabular-nums">
                        <span className="text-slate-400 text-[11px]">({sharePct}%)</span>
                        <span className="font-bold text-slate-900 dark:text-slate-100">{formatRupiah(item.amount)}</span>
                      </div>
                    </div>
                    {/* Visual Bar */}
                    <div className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-700"
                        style={{ width: `${widthPct}%`, backgroundColor: item.color }}
                      />
                    </div>
                  </motion.div>
                )
              })}
            </div>
          )}
        </section>

        {/* Evaluasi Aturan 50/30/20 */}
        <section className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
              Evaluasi Alokasi 50 / 30 / 20
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {allocationPending ? (
                <Skeleton className="h-4 w-28" />
              ) : (
                `Acuan: ${formatRupiah(budget503020.effectiveBaseline)}`
              )}
            </span>
          </div>

          {allocationPending ? (
            <div
              className="grid grid-cols-1 sm:grid-cols-3 gap-3"
              aria-busy="true"
              aria-label="Memuat evaluasi alokasi"
            >
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-[126px] rounded-2xl" />
              ))}
            </div>
          ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
            {/* Needs */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Kebutuhan Pokok (Needs)</p>
              <p className="text-xs text-slate-400 mt-0.5">Target: 50%</p>
              <p className="text-2xl font-black tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
                {ratios.needsPct}%
              </p>
              <p className="text-xs tabular-nums font-medium text-slate-600 dark:text-slate-400 mt-1">
                {formatRupiahCompact(ratios.needsAmount)}
              </p>
            </div>

            {/* Wants */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Gaya Hidup & Keinginan (Wants)</p>
              <p className="text-xs text-slate-400 mt-0.5">Target: 30%</p>
              <p className="text-2xl font-black tabular-nums text-amber-600 dark:text-amber-400 mt-1">
                {ratios.wantsPct}%
              </p>
              <p className="text-xs tabular-nums font-medium text-slate-600 dark:text-slate-400 mt-1">
                {formatRupiahCompact(ratios.wantsAmount)}
              </p>
            </div>

            {/* Savings */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Tabungan & Investasi (Savings)</p>
              <p className="text-xs text-slate-400 mt-0.5">Target: 20%</p>
              <p className="text-2xl font-black tabular-nums text-indigo-600 dark:text-indigo-400 mt-1">
                {ratios.savingsPct}%
              </p>
              <p className="text-xs tabular-nums font-medium text-slate-600 dark:text-slate-400 mt-1">
                {formatRupiahCompact(ratios.savingsAmount)}
              </p>
            </div>
          </div>
          )}
        </section>
      </div>
    </RealtimeProvider>
  )
}
