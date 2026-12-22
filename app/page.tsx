'use client'

import { useState, useMemo } from 'react'
import { motion } from 'framer-motion'
import { RealtimeProvider } from '@/components/dashboard/RealtimeProvider'
import { DashboardHeader } from '@/components/dashboard/DashboardHeader'
import { HeroCard } from '@/components/dashboard/HeroCard'
import { DailyBudgetCard } from '@/components/dashboard/DailyBudgetCard'
import { MenuGrid } from '@/components/dashboard/MenuGrid'
import { NeedsWantsSavings } from '@/components/dashboard/NeedsWantsSavings'
import { UpcomingBillsCard } from '@/components/dashboard/UpcomingBillsCard'
import { CalendarHeatmap } from '@/components/dashboard/CalendarHeatmap'
import { HealthScore } from '@/components/dashboard/HealthScore'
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
import { compute503020, computeFinancialHealthScore, resolveCustomBaseline } from '@/lib/financialEngine'
import { usePersonalDebtTotal } from '@/hooks/usePersonalDebtTotal'
import { formatMonthYear } from '@/lib/formatters'

export default function DashboardPage() {
  const [date, setDate] = useState(new Date())
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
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
  const { dailyExpenses } = useDailyExpenses(date)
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
    budgets as any,
    transactions,
    date,
    assets,
    unpaidBillsThisMonth
  )
  const todayExpense = useMemo(() =>
    transactions
      .filter(t => t.transaction_date === todayStr && t.flow_type === 'EXPENSE')
      .reduce((s, t) => s + t.amount, 0)
  , [transactions, todayStr])

  const todayIncome = useMemo(() =>
    transactions
      .filter(t => t.transaction_date === todayStr && t.flow_type === 'INCOME')
      .reduce((s, t) => s + t.amount, 0)
  , [transactions, todayStr])

  // Food spending today
  const todayFoodExpense = useMemo(() =>
    transactions
      .filter(t => t.transaction_date === todayStr && t.flow_type === 'EXPENSE' && t.category === 'Makanan & Minuman')
      .reduce((s, t) => s + t.amount, 0)
  , [transactions, todayStr])

  // Categorized expenses — bucket comes from the user's category list (defaults +
  // custom), and every category maps to needs or wants so that
  // Needs + Wants always equals total expenses.
  const expenseOnly = useMemo(() => transactions.filter(t => t.flow_type === 'EXPENSE'), [transactions])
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
  // Cloud-synced custom baseline (falls back to localStorage cache).
  const customBaseline = resolveCustomBaseline(userSettings.custom_baseline)

  // 50/30/20 calculation with Hybrid Baseline Denominator (B_eff)
  const budget503020 = useMemo(() => {
    return compute503020(
      needsTotal,
      wantsTotal,
      metrics.totalBudgetThisMonth,
      metrics.totalIncomeThisMonth,
      isCurrentMonth ? date.getDate() : daysInMonth,
      daysInMonth,
      customBaseline,
      savingsSpentTotal
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsTotal, wantsTotal, savingsSpentTotal, metrics.totalBudgetThisMonth, metrics.totalIncomeThisMonth, date, daysInMonth, isCurrentMonth, baselineTick, customBaseline])

  // Budget discipline score (0–100)
  const budgetDiscipline = useMemo(() =>
    budget503020.effectiveBaseline > 0
      ? Math.max(100 - Math.max((metrics.totalExpenseThisMonth / budget503020.effectiveBaseline) * 100 - 100, 0), 0)
      : 50
  , [metrics.totalExpenseThisMonth, budget503020.effectiveBaseline])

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
      transactions.length === 0 && metrics.totalIncomeThisMonth === 0 && metrics.totalBudgetThisMonth === 0,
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
    transactions.length,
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

  function handleRefreshAll() {
    setBaselineTick((t) => t + 1)
    refetchAccounts()
    refetchBudgets()
    refetchTransactions()
  }

  const isInitialLoading = accountsLoading || budgetsLoading || transactionsLoading
  const loadError = accountsError || budgetsError || transactionsError

  return (
    <RealtimeProvider>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.35 }}
        className="flex flex-col gap-5 pb-8"
      >
        <DashboardHeader
          budgets={budgets}
          accounts={accounts}
          goals={goals}
          todayFoodExpense={todayFoodExpense}
          foodDailyLimit={dailySettings.foodDailyLimit}
          // The overbudget alert talks about "bulan ini", so never feed it a past month.
          safeToSpendDaily={isCurrentMonth ? metrics.safeToSpendDaily ?? 0 : 0}
        />

        {/* Month navigation */}
        <div className="px-5 flex justify-end -mt-2 mb-1">
          <MonthPicker date={date} onChange={setDate} />
        </div>

        {loadError && (
          <div className="px-5">
            <ErrorBanner message={loadError} onRetry={handleRefreshAll} />
          </div>
        )}

        {isInitialLoading ? (
          <DashboardSkeleton />
        ) : (
          <div className="px-5 flex flex-col gap-5">
            {/* Above the fold: daily + monthly status side by side on desktop */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className={`min-w-0 ${isCurrentMonth ? 'lg:col-span-7' : 'lg:col-span-12'}`}>
                <HeroCard
                  safeToSpendDaily={metrics.safeToSpendDaily ?? 0}
                  todayExpense={todayExpense}
                  todayIncome={todayIncome}
                  monthExpense={metrics.totalExpenseThisMonth}
                  monthIncome={metrics.totalIncomeThisMonth}
                  unpaidBillsThisMonth={metrics.unpaidBillsThisMonth}
                  totalBudget={metrics.totalBudgetThisMonth}
                  overBudgetAmount={metrics.overBudgetAmount}
                  liquidAssets={metrics.liquidAssets}
                  daysRemaining={metrics.daysRemainingInMonth}
                  isPastMonth={!isCurrentMonth}
                  periodLabel={formatMonthYear(date)}
                />
              </div>

              {/* Daily Budget Tracker Widget — only meaningful for the current month */}
              {isCurrentMonth && (
                <div className="min-w-0 lg:col-span-5">
                  <DailyBudgetCard
                    todayFoodExpense={todayFoodExpense}
                    todayTotalExpense={todayExpense}
                    safeToSpendDaily={metrics.safeToSpendDaily ?? 0}
                    hasMonthlyBudget={metrics.totalBudgetThisMonth > 0}
                  />
                </div>
              )}
            </div>

            <MenuGrid />

            {/* Desktop: left 7 cols (50/30/20 + calendar), right 5 cols (bills + health + recent).
                Mobile keeps the existing single-column order via `contents` + order-*. */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="contents lg:col-span-7 lg:flex lg:flex-col lg:gap-5">
                <div className="order-1 min-w-0">
                  <NeedsWantsSavings
                    needsAmount={needsTotal}
                    wantsAmount={wantsTotal}
                    savingsAmount={budget503020.savingsAmount}
                    totalIncome={metrics.totalIncomeThisMonth}
                    daysInMonth={daysInMonth}
                    currentDay={isCurrentMonth ? date.getDate() : daysInMonth}
                    totalBudgetLimit={metrics.totalBudgetThisMonth}
                    effectiveBaseline={budget503020.effectiveBaseline}
                    baselineSource={budget503020.baselineSource}
                    needsPacingStatus={budget503020.needsPacingStatus}
                    isPastMonth={!isCurrentMonth}
                    onRefresh={handleRefreshAll}
                  />
                </div>

                <div className="order-3 min-w-0">
                  <CalendarHeatmap
                    year={date.getFullYear()}
                    month={date.getMonth() + 1}
                    dailyExpenses={dailyExpenses}
                    selectedDate={selectedDate}
                    onSelectDate={setSelectedDate}
                  />
                </div>
              </div>

              <div className="contents lg:col-span-5 lg:flex lg:flex-col lg:gap-5">
                <div className="order-2 min-w-0">
                  <UpcomingBillsCard />
                </div>

                <div className="order-4 min-w-0">
                  <HealthScore
                    netWorth={metrics.netWorth}
                    savingsRate={budget503020.savingsPctOfBaseline}
                    budgetDiscipline={budgetDiscipline}
                    liquidAssets={metrics.liquidAssets}
                    avgMonthlyExpense={hasExpenseHistory ? historicalAvgExpense : budget503020.effectiveBaseline}
                    compositeScore={healthResult.score}
                    compositeLabel={healthResult.label}
                    compositeColor={healthResult.color}
                    compositeBg={healthResult.bg}
                    scoreBreakdown={healthResult.breakdown}
                  />
                </div>

                <div className="order-5 min-w-0">
                  <RecentTransactions
                    transactions={filteredTransactions}
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </motion.div>
    </RealtimeProvider>
  )
}
