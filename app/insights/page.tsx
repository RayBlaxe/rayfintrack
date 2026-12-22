'use client'

import { useState, useMemo, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import { PieChart, TrendingUp } from 'lucide-react'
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
import { NeedsWantsSavings } from '@/components/dashboard/NeedsWantsSavings'
import { MonthPicker } from '@/components/shared/MonthPicker'
import { PageHeader } from '@/components/shared/PageHeader'
import { EmptyState, ErrorBanner } from '@/components/shared/StateFeedback'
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
import { cn } from '@/lib/utils'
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
    <div className="space-y-1.5 rounded-lg border border-border bg-popover p-3 text-xs shadow-md">
      <p className="font-semibold text-foreground">{label}</p>
      <div className="flex items-center justify-between gap-4">
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <span className="h-2 w-2 rounded-full bg-income" />
          Pemasukan
        </span>
        <span className="font-semibold tabular-nums text-foreground">{formatRupiah(pemasukan)}</span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <span className="h-2 w-2 rounded-full bg-expense" />
          Pengeluaran
        </span>
        <span className="font-semibold tabular-nums text-foreground">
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
      className="space-y-2 rounded-xl border border-border bg-card p-4 md:p-5"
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
      color: CATEGORY_COLORS[category] || 'var(--muted-foreground)',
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
      ? { label: 'Butuh data historis', color: 'text-muted-foreground' }
      : runway.months >= 6
      ? { label: 'Sangat aman', color: 'text-income' }
      : runway.months >= 3
      ? { label: 'Cukup', color: 'text-warning' }
      : { label: 'Waspada', color: 'text-expense' }

  // 5. Top category & anomaly
  const topCategory = categorySpendingList[0]

  const allocationPending = txPending || budgetsLoading

  return (
    <RealtimeProvider>
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Insights"
          description="Pos pengeluaran, rasio 50/30/20, dan ketahanan dana"
          month={<MonthPicker date={date} onChange={setDate} />}
        />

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
          <section className="rounded-xl border border-border bg-card p-4 md:p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm text-muted-foreground">Ketahanan dana darurat</h2>
              {runwayMonths !== null && (
                <span className={cn('text-xs font-semibold', runwayStatus.color)}>{runwayStatus.label}</span>
              )}
            </div>
            <p
              className={cn(
                'mt-1 text-xl font-semibold tabular-nums',
                runwayMonths === null ? 'text-muted-foreground' : 'text-foreground'
              )}
            >
              {runwayMonths === null ? 'Butuh data historis' : `${runwayMonths} bulan`}
            </p>
            <p className="mt-1 text-xs tabular-nums text-muted-foreground">
              {runwayMonths === null
                ? `Kas likuid ${formatRupiah(totalLiquidCash)}. Butuh minimal 1 bulan penuh pengeluaran.`
                : `Kas likuid ${formatRupiah(totalLiquidCash)} ÷ rata-rata ${formatRupiah(runway.avgMonthlyExpense)}/bulan (${runway.monthsWithData} bulan data)`}
            </p>
          </section>
          )}

          {/* Top Expense Category */}
          {txPending ? (
            <MetricCardSkeleton label="Memuat pos pengeluaran terbesar" />
          ) : (
          <section className="rounded-xl border border-border bg-card p-4 md:p-5">
            <h2 className="text-sm text-muted-foreground">Pos pengeluaran terbesar</h2>
            <p
              className={cn(
                'mt-1 text-xl font-semibold',
                topCategory ? 'text-foreground' : 'text-muted-foreground'
              )}
            >
              {topCategory ? topCategory.category : 'Belum ada pengeluaran'}
            </p>
            {topCategory && (
              <p className="mt-1 text-xs tabular-nums text-muted-foreground">
                {`${formatRupiah(topCategory.amount)}, ${Math.round((topCategory.amount / (totalExpense || 1)) * 100)}% dari total pengeluaran`}
              </p>
            )}
          </section>
          )}
        </div>

        {/* Cashflow 6 Bulan */}
        <section className="space-y-4 rounded-xl border border-border bg-card p-4 md:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-foreground">Arus kas 6 bulan</h2>
            <div className="flex items-center gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-income" />
                Pemasukan
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-expense" />
                Pengeluaran
              </span>
            </div>
          </div>

          {cashflowLoading ? (
            <Skeleton className="h-[240px] w-full rounded-lg" />
          ) : !hasCashflowData ? (
            <EmptyState
              className="h-[240px] justify-center"
              icon={TrendingUp}
              title="Belum ada data arus kas"
              description="Belum ada pemasukan atau pengeluaran dalam 6 bulan terakhir."
            />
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
                    stroke="var(--border)"
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v: number) => (v === 0 ? '' : formatRupiahCompact(v))}
                    tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
                    axisLine={false}
                    tickLine={false}
                    width={68}
                  />
                  <Tooltip
                    content={<CashflowTooltip />}
                    cursor={{ fill: 'var(--surface-2)' }}
                  />
                  <Bar
                    dataKey="pemasukan"
                    name="Pemasukan"
                    fill="var(--income)"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={24}
                  />
                  <Bar
                    dataKey="pengeluaran"
                    name="Pengeluaran"
                    fill="var(--expense)"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={24}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Grafik Batang Pos Pengeluaran (Post Graph) */}
        <section className="space-y-5 rounded-xl border border-border bg-card p-4 md:p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-foreground">Distribusi pos pengeluaran</h2>
            <div className="text-sm tabular-nums text-muted-foreground">
              {txPending ? <Skeleton className="h-4 w-28" /> : `Total ${formatRupiah(totalExpense)}`}
            </div>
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
            <EmptyState icon={PieChart} title="Belum ada catatan pengeluaran pada periode ini" />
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
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <div className="flex min-w-0 items-center gap-2 text-foreground">
                        <span aria-hidden="true">{item.emoji}</span>
                        <span className="truncate">{item.category}</span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2.5 tabular-nums">
                        <span className="text-xs text-muted-foreground">{sharePct}%</span>
                        <span className="font-semibold text-foreground">{formatRupiah(item.amount)}</span>
                      </div>
                    </div>
                    {/* Visual Bar */}
                    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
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

        {/* Same card and same numbers as the dashboard */}
        {allocationPending ? (
          <MetricCardSkeleton label="Memuat evaluasi alokasi" />
        ) : (
          <NeedsWantsSavings
            allocation={budget503020}
            daysInMonth={daysInMonth}
            currentDay={isCurrentMonth ? date.getDate() : daysInMonth}
            totalBudgetLimit={totalBudgetThisMonth}
            isPastMonth={!isCurrentMonth}
          />
        )}
      </div>
    </RealtimeProvider>
  )
}
