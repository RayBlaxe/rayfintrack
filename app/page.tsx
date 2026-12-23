'use client'

import { useEffect, useState, useMemo, useRef } from 'react'
import { useReducedMotion } from 'framer-motion'
import { RealtimeProvider } from '@/components/dashboard/RealtimeProvider'
import { DashboardHeader } from '@/components/dashboard/DashboardHeader'
import { HeroCard } from '@/components/dashboard/HeroCard'
import { DailyBudgetCard } from '@/components/dashboard/DailyBudgetCard'
import { NeedsWantsSavings } from '@/components/dashboard/NeedsWantsSavings'
import { UpcomingBillsCard } from '@/components/dashboard/UpcomingBillsCard'
import { CalendarHeatmap } from '@/components/dashboard/CalendarHeatmap'
import { HEALTH_SCORE_ANCHOR, HealthScore } from '@/components/dashboard/HealthScore'
import { RecentTransactions } from '@/components/dashboard/RecentTransactions'
import { MonthPicker } from '@/components/shared/MonthPicker'
import { DashboardSkeleton, ErrorBanner } from '@/components/shared/StateFeedback'
import { useAccounts } from '@/hooks/useAccounts'
import { useAssets } from '@/hooks/useAssets'
import { useBudgets } from '@/hooks/useBudgets'
import { useGoals } from '@/hooks/useGoals'
import { useTransactions } from '@/hooks/useTransactions'
import { useDashboardMetrics } from '@/hooks/useDashboardMetrics'
import { useDailyExpenses } from '@/hooks/useDailyExpenses'
import { useDailyBudgetSettings } from '@/hooks/useDailyBudgetSettings'
import { useUserSettings } from '@/hooks/useUserSettings'
import { useRecurringBills } from '@/hooks/useRecurringBills'
import { useCategories } from '@/hooks/useCategories'
import { useHistoricalMonthlyExpense } from '@/hooks/useHistoricalMonthlyExpense'
import { resolveExpenseBucket, type CategoryBucket } from '@/lib/categoryBuckets'
import { excludeBalanceAdjustments } from '@/lib/constants'
import { compute503020, computeFinancialHealthScore, resolveCustomBaseline } from '@/lib/financialEngine'
import { usePersonalDebtTotal } from '@/hooks/usePersonalDebtTotal'
import { formatDateShort, formatMonthYear } from '@/lib/formatters'
import { cn } from '@/lib/utils'

export default function DashboardPage() {
  const [date, setDate] = useState(new Date())
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const prefersReducedMotion = useReducedMotion()
  // Bumped whenever data is refreshed manually (e.g. custom 50/30/20 target saved in
  // localStorage) so the derived baseline memo recomputes without a page reload.
  const [baselineTick, setBaselineTick] = useState(0)

  const {
    accounts,
    loading: accountsLoading,
    error: accountsError,
    refetch: refetchAccounts,
  } = useAccounts()
  const { assets } = useAssets()
  const {
    budgets,
    loading: budgetsLoading,
    error: budgetsError,
    refetch: refetchBudgets,
  } = useBudgets(date)
  const { goals } = useGoals()
  const {
    transactions,
    loading: transactionsLoading,
    error: transactionsError,
    refetch: refetchTransactions,
  } = useTransactions({ date, limit: 5000 })
  const { dailyExpenses, error: dailyExpensesError, refetch: refetchDailyExpenses } = useDailyExpenses(date)
  const { settings: dailySettings } = useDailyBudgetSettings()
  const { settings: userSettings } = useUserSettings()
  const { bills, payments } = useRecurringBills()
  const { categories } = useCategories()
  const { avgMonthlyExpense: historicalAvgExpense, hasHistory: hasExpenseHistory } =
    useHistoricalMonthlyExpense(3)

  // True only for the real current calendar month (WIB/local clock)
  const isCurrentMonth = useMemo(() => {
    const now = new Date()
    return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth()
  }, [date])

  // Today's figures (WIB timezone)
  const todayStr = useMemo(() => {
    return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' })
  }, [])

  // Unpaid active recurring bills due in the current Asia/Jakarta month
  const unpaidBillsThisMonth = useMemo(() => {
    const currentJakartaMonth = todayStr.slice(0, 7)
    return bills
      .filter((bill) => {
        if (bill.status !== 'ACTIVE') return false
        const billDueDate = bill.due_date.slice(0, 10)
        if (billDueDate.slice(0, 7) !== currentJakartaMonth) return false

        const isPaid = payments.some((p) => {
          if (p.bill_id !== bill.id) return false
          const periodDate = p.period.slice(0, 10)
          if (periodDate === billDueDate) return true
          return bill.cycle !== 'WEEKLY' && periodDate.slice(0, 7) === currentJakartaMonth
        })
        return !isPaid
      })
      .reduce((sum, bill) => sum + (Number(bill.amount) || 0), 0)
  }, [bills, payments, todayStr])

  const metrics = useDashboardMetrics(
    accounts,
    budgets,
    transactions,
    date,
    assets,
    unpaidBillsThisMonth
  )
  // Figures use this; the transaction list below still shows every row.
  const countedTransactions = useMemo(() => excludeBalanceAdjustments(transactions), [transactions])

  const todayExpense = useMemo(() =>
    countedTransactions
      .filter(t => t.transaction_date === todayStr && t.flow_type === 'EXPENSE')
      .reduce((s, t) => s + t.amount, 0)
  , [countedTransactions, todayStr])

  // Food spending today
  const todayFoodExpense = useMemo(() =>
    countedTransactions
      .filter(t => t.transaction_date === todayStr && t.flow_type === 'EXPENSE' && t.category === 'Makanan & Minuman')
      .reduce((s, t) => s + t.amount, 0)
  , [countedTransactions, todayStr])

  // Categorized expenses — bucket comes from the user's category list (defaults +
  // custom), and every category maps to needs or wants so that
  // Needs + Wants always equals total expenses.
  const expenseOnly = useMemo(() => countedTransactions.filter(t => t.flow_type === 'EXPENSE'), [countedTransactions])
  const bucketMap = useMemo<Map<string, CategoryBucket>>(
    () => new Map(categories.map((c) => [c.name, c.budget_bucket as CategoryBucket])),
    [categories]
  )
  const needsTotal = useMemo(
    () => expenseOnly.filter(t => resolveExpenseBucket(t.category, bucketMap) === 'needs').reduce((s, t) => s + t.amount, 0),
    [expenseOnly, bucketMap]
  )
  const wantsTotal = useMemo(
    () => expenseOnly.filter(t => resolveExpenseBucket(t.category, bucketMap) === 'wants').reduce((s, t) => s + t.amount, 0),
    [expenseOnly, bucketMap]
  )
  const savingsSpentTotal = useMemo(
    () => expenseOnly.filter(t => resolveExpenseBucket(t.category, bucketMap) === 'savings').reduce((s, t) => s + t.amount, 0),
    [expenseOnly, bucketMap]
  )

  const daysInMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  const currentDay = isCurrentMonth ? date.getDate() : daysInMonth
  // Cloud-synced custom baseline (falls back to localStorage cache).
  const customBaseline = resolveCustomBaseline(userSettings.custom_baseline)

  // 50/30/20 calculation with Hybrid Baseline Denominator (B_eff)
  const budget503020 = useMemo(() => {
    return compute503020(
      needsTotal,
      wantsTotal,
      metrics.totalBudgetThisMonth,
      metrics.totalIncomeThisMonth,
      currentDay,
      daysInMonth,
      customBaseline,
      savingsSpentTotal
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsTotal, wantsTotal, savingsSpentTotal, metrics.totalBudgetThisMonth, metrics.totalIncomeThisMonth, currentDay, daysInMonth, baselineTick, customBaseline])

  // Active Personal Debt
  const personalDebts = usePersonalDebtTotal()

  const totalAssetValue = metrics.assetValue ?? 0

  // 4-Pillar Composite Financial Health Score
  const healthResult = useMemo(() => {
    return computeFinancialHealthScore(
      needsTotal,
      wantsTotal,
      metrics.totalExpenseThisMonth,
      budget503020.effectiveBaseline,
      metrics.liquidAssets,
      metrics.ccDebt,
      personalDebts,
      totalAssetValue,
      countedTransactions.length === 0 && metrics.totalIncomeThisMonth === 0 && metrics.totalBudgetThisMonth === 0,
      hasExpenseHistory ? historicalAvgExpense : null
    )
  }, [
    needsTotal,
    wantsTotal,
    metrics.totalExpenseThisMonth,
    budget503020.effectiveBaseline,
    metrics.liquidAssets,
    metrics.ccDebt,
    personalDebts,
    totalAssetValue,
    countedTransactions.length,
    metrics.totalIncomeThisMonth,
    metrics.totalBudgetThisMonth,
    hasExpenseHistory,
    historicalAvgExpense,
  ])

  // Filtered transactions by calendar click
  const filteredTransactions = useMemo(() =>
    selectedDate
      ? transactions.filter(t => t.transaction_date === selectedDate)
      : transactions.slice(0, 10)
  , [transactions, selectedDate])

  function handleMonthChange(next: Date) {
    // A selected day only makes sense inside the month it was picked in.
    setSelectedDate(null)
    setDate(next)
  }

  function handleSelectDate(next: string | null) {
    setSelectedDate(next)
    // Stacked layout: bring the list header (with the filter chip) into view.
    // `nearest` does nothing when it is already visible, e.g. side by side.
    if (next) {
      requestAnimationFrame(() =>
        listRef.current?.scrollIntoView({
          block: 'nearest',
          behavior: prefersReducedMotion ? 'auto' : 'smooth',
        })
      )
    }
  }

  function handleRefreshAll() {
    setBaselineTick((t) => t + 1)
    refetchAccounts()
    refetchBudgets()
    refetchTransactions()
    refetchDailyExpenses()
  }

  const isInitialLoading = accountsLoading || budgetsLoading || transactionsLoading
  const loadError = accountsError || budgetsError || transactionsError || dailyExpensesError

  // The profile links to the score card, which only exists once the data is in. The hash
  // is dropped after use so that changing the month doesn't scroll down again.
  useEffect(() => {
    if (isInitialLoading || window.location.hash !== `#${HEALTH_SCORE_ANCHOR}`) return
    document.getElementById(HEALTH_SCORE_ANCHOR)?.scrollIntoView()
    window.history.replaceState(null, '', window.location.pathname)
  }, [isInitialLoading])

  return (
    <RealtimeProvider>
      <div className="flex flex-col gap-6">
        <DashboardHeader
          budgets={budgets}
          accounts={accounts}
          goals={goals}
          todayFoodExpense={todayFoodExpense}
          foodDailyLimit={dailySettings.foodDailyLimit}
          // The overbudget alert talks about "bulan ini", so never feed it a past month.
          safeToSpendDaily={isCurrentMonth ? metrics.safeToSpendDaily ?? 0 : 0}
          budgetExhausted={isCurrentMonth && metrics.budgetExhausted}
          month={<MonthPicker date={date} onChange={handleMonthChange} />}
        />

        {loadError && <ErrorBanner message={loadError} onRetry={handleRefreshAll} />}

        {isInitialLoading ? (
          <DashboardSkeleton />
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className={cn('min-w-0', isCurrentMonth ? 'lg:col-span-7' : 'lg:col-span-12')}>
              <HeroCard
                safeToSpendDaily={metrics.safeToSpendDaily ?? 0}
                todayExpense={todayExpense}
                monthExpense={metrics.totalExpenseThisMonth}
                monthIncome={metrics.totalIncomeThisMonth}
                unpaidBillsThisMonth={metrics.unpaidBillsThisMonth}
                totalBudget={metrics.totalBudgetThisMonth}
                overBudgetAmount={metrics.overBudgetAmount}
                budgetExhausted={metrics.budgetExhausted}
                liquidAssets={metrics.liquidAssets}
                daysRemaining={metrics.daysRemainingInMonth}
                isPastMonth={!isCurrentMonth}
                periodLabel={formatMonthYear(date)}
              />
            </div>

            {/* Daily limits only mean something for the current month */}
            {isCurrentMonth && (
              <div className="min-w-0 lg:col-span-5">
                <DailyBudgetCard
                  todayFoodExpense={todayFoodExpense}
                  todayTotalExpense={todayExpense}
                  safeToSpendDaily={metrics.safeToSpendDaily ?? 0}
                  overBudgetAmount={metrics.overBudgetAmount}
                  budgetExhausted={metrics.budgetExhausted}
                  hasMonthlyBudget={metrics.totalBudgetThisMonth > 0}
                />
              </div>
            )}

            <div className="min-w-0 lg:col-span-7">
              <NeedsWantsSavings
                allocation={budget503020}
                daysInMonth={daysInMonth}
                currentDay={currentDay}
                totalBudgetLimit={metrics.totalBudgetThisMonth}
                isPastMonth={!isCurrentMonth}
                onRefresh={handleRefreshAll}
              />
            </div>
            <div className="min-w-0 lg:col-span-5">
              <UpcomingBillsCard />
            </div>

            {/* Calendar filters the list right next to it (below it on mobile) */}
            <div className="min-w-0 self-start lg:col-span-5">
              <CalendarHeatmap
                year={date.getFullYear()}
                month={date.getMonth() + 1}
                dailyExpenses={dailyExpenses}
                selectedDate={selectedDate}
                onSelectDate={handleSelectDate}
              />
            </div>
            <div className="min-w-0 self-start lg:col-span-7">
              {/* Scroll target: roughly the list header plus its first rows, kept clear of the dock */}
              <div ref={listRef} className="pointer-events-none absolute h-48 w-px scroll-mb-24" aria-hidden="true" />
              <RecentTransactions
                transactions={filteredTransactions}
                title={selectedDate ? 'Transaksi' : 'Transaksi terbaru'}
                viewAllHref="/transactions"
                filterLabel={selectedDate ? formatDateShort(selectedDate) : undefined}
                onClearFilter={() => setSelectedDate(null)}
              />
            </div>

            <div className="min-w-0 lg:col-span-12">
              <HealthScore result={healthResult} />
            </div>
          </div>
        )}
      </div>
    </RealtimeProvider>
  )
}
