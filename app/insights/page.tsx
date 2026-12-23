'use client'

import { useMemo, useState } from 'react'
import { NotebookPen, Plus } from 'lucide-react'
import { RealtimeProvider } from '@/components/dashboard/RealtimeProvider'
import { BreakdownTabs } from '@/components/insights/BreakdownTabs'
import { CashflowChart } from '@/components/insights/CashflowChart'
import { CategorySection } from '@/components/insights/CategorySection'
import { HabitStatsCard, RisingCategoriesCard } from '@/components/insights/HabitCards'
import { CardSkeleton, CategorySkeleton, SummarySkeleton } from '@/components/insights/InsightSkeletons'
import { LearningsCard } from '@/components/insights/LearningsCard'
import { PeriodControl } from '@/components/insights/PeriodControl'
import { RunwayCard } from '@/components/insights/RunwayCard'
import { SummaryHero } from '@/components/insights/SummaryHero'
import { WeekdayCard } from '@/components/insights/WeekdayCard'
import { PageHeader } from '@/components/shared/PageHeader'
import { EmptyState, ErrorBanner } from '@/components/shared/StateFeedback'
import { Button } from '@/components/ui/button'
import { useQuickAdd } from '@/context/QuickAddContext'
import { useAccounts } from '@/hooks/useAccounts'
import { useBudgetTotals } from '@/hooks/useBudgetTotals'
import { useCategories } from '@/hooks/useCategories'
import { useHistoricalMonthlyExpense } from '@/hooks/useHistoricalMonthlyExpense'
import { useTransactionRange } from '@/hooks/useTransactionRange'
import { useUserSettings } from '@/hooks/useUserSettings'
import type { CategoryBucket } from '@/lib/categoryBuckets'
import { excludeBalanceAdjustments } from '@/lib/constants'
import { computeNetWorth, resolveCustomBaseline } from '@/lib/financialEngine'
import {
  MIN_EXPENSES,
  analyzePeriod,
  buildCategorySlices,
  buildLearnings,
  computeMonthlyCashflow,
  computePeriodAllocation,
  groupSpending,
  resolveLoadRanges,
  resolvePeriod,
  type PeriodKey,
} from '@/lib/insights'

export default function InsightsPage() {
  const [periodKey, setPeriodKey] = useState<PeriodKey>('this-month')
  const openQuickAdd = useQuickAdd()

  const today = useMemo(() => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' }), [])
  const ranges = useMemo(() => resolveLoadRanges(today), [today])
  const period = useMemo(() => resolvePeriod(periodKey, today), [periodKey, today])

  // Every period lies inside `recent`; only the comparison for "6 bulan" reaches
  // further back, so those months load the first time it is picked.
  const needsOlder = period.previous.start < ranges.recent.start
  const recent = useTransactionRange(ranges.recent)
  const older = useTransactionRange(ranges.older, needsOlder)

  const budgets = useBudgetTotals(ranges.recentMonths)
  const { accounts, loading: accountsLoading, error: accountsError, refetch: refetchAccounts } = useAccounts()
  const { categories } = useCategories()
  const { settings: userSettings } = useUserSettings()
  const history = useHistoricalMonthlyExpense(3)

  const transactions = useMemo(
    () => (needsOlder ? [...recent.transactions, ...older.transactions] : recent.transactions),
    [needsOlder, recent.transactions, older.transactions]
  )
  const analysis = useMemo(
    () => analyzePeriod(transactions, period, !needsOlder || older.loaded),
    [transactions, period, needsOlder, older.loaded]
  )
  const cashflow = useMemo(
    () => computeMonthlyCashflow(recent.transactions, ranges.recentMonths),
    [recent.transactions, ranges.recentMonths]
  )

  const bucketMap = useMemo<Map<string, CategoryBucket>>(
    () => new Map(categories.map((c) => [c.name, c.budget_bucket])),
    [categories]
  )
  const customBaseline = resolveCustomBaseline(userSettings.custom_baseline)
  const allocation = useMemo(
    () => (budgets.loading ? null : computePeriodAllocation(analysis, bucketMap, budgets.totals, customBaseline)),
    [analysis, bucketMap, budgets.loading, budgets.totals, customBaseline]
  )

  const slices = useMemo(() => {
    const allExpenses = excludeBalanceAdjustments(recent.transactions).filter((t) => t.flow_type === 'EXPENSE')
    return buildCategorySlices(
      analysis.categories,
      analysis.previous?.categories ?? null,
      groupSpending(allExpenses, (t) => t.category)
    )
  }, [analysis, recent.transactions])
  const learnings = useMemo(() => buildLearnings(analysis, allocation), [analysis, allocation])

  const expenseCount = analysis.expenses.length
  const loadError = recent.error || older.error || accountsError || budgets.error || history.error
  const retry = () => {
    recent.refetch()
    if (needsOlder) older.refetch()
    refetchAccounts()
    budgets.refetch()
    history.refetch()
  }

  return (
    <RealtimeProvider>
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Profil finansial"
          description="Pahami pola uangmu dari catatan yang kamu buat"
          month={<PeriodControl value={periodKey} onChange={setPeriodKey} />}
        />

        {loadError && <ErrorBanner message={loadError} onRetry={retry} />}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* After a failed first load there are no totals to show, only the banner. */}
          {(recent.pending || recent.loaded) && (
            <div className="min-w-0 lg:col-span-7">
              {recent.pending ? (
                <SummarySkeleton />
              ) : (
                <SummaryHero analysis={analysis} comparisonPending={older.pending} />
              )}
            </div>
          )}
          <div className="min-w-0 lg:col-span-5">
            {accountsLoading || history.loading ? (
              <CardSkeleton label="Memuat ketahanan dana darurat" />
            ) : (
              <RunwayCard
                liquidAssets={computeNetWorth(accounts, []).liquidAssets}
                avgMonthlyExpense={history.hasHistory ? history.avgMonthlyExpense : null}
                monthsWithData={history.monthsWithData}
              />
            )}
          </div>
        </div>

        {recent.pending ? (
          <>
            <CategorySkeleton />
            <CardSkeleton label="Memuat rincian pengeluaran" bodyClassName="h-32" />
            <CardSkeleton label="Memuat pola dan kebiasaan" bodyClassName="h-60" />
          </>
        ) : recent.loaded ? (
          <>
            {expenseCount < MIN_EXPENSES ? (
              <EmptyState
                className="rounded-xl border border-border bg-card"
                icon={NotebookPen}
                title={
                  expenseCount === 0
                    ? 'Belum ada pengeluaran di periode ini'
                    : `Baru ada ${expenseCount} pengeluaran di periode ini`
                }
                description={`Mulai dari ${MIN_EXPENSES} catatan, kamu bisa melihat ke mana uangmu pergi dan pola belanjamu. Terus catat, ya.`}
                action={
                  <div className="flex flex-wrap justify-center gap-2">
                    <Button type="button" onClick={openQuickAdd} className="h-11 rounded-lg shadow-none md:h-10">
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      Tambah transaksi
                    </Button>
                    {periodKey === 'this-month' && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setPeriodKey('last-month')}
                        className="h-11 rounded-lg shadow-none md:h-10"
                      >
                        Lihat bulan lalu
                      </Button>
                    )}
                  </div>
                }
              />
            ) : (
              <>
                <CategorySection
                  slices={slices}
                  total={analysis.totals.expense}
                  multiMonth={period.months.length > 1}
                  comparisonPending={older.pending}
                />
                <BreakdownTabs expenses={analysis.expenses} allocation={allocation} />
              </>
            )}

            <section aria-labelledby="patterns-title" className="flex flex-col gap-4">
              <h2 id="patterns-title" className="text-lg font-semibold tracking-tight text-foreground">
                Pola & kebiasaan
              </h2>
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {expenseCount < MIN_EXPENSES ? (
                  <div className="min-w-0 lg:col-span-12">
                    <CashflowChart months={cashflow} />
                  </div>
                ) : (
                  <>
                    <div className="min-w-0 lg:col-span-5">
                      <WeekdayCard daily={analysis.daily} />
                    </div>
                    <div className="min-w-0 lg:col-span-7">
                      <CashflowChart months={cashflow} />
                    </div>
                    {(older.pending || analysis.previous) && (
                      <div className="min-w-0 lg:col-span-5">
                        {older.pending ? (
                          <CardSkeleton label="Memuat perbandingan kategori" bodyClassName="h-32" />
                        ) : (
                          <RisingCategoriesCard analysis={analysis} />
                        )}
                      </div>
                    )}
                    <div
                      className={
                        older.pending || analysis.previous ? 'min-w-0 lg:col-span-7' : 'min-w-0 lg:col-span-12'
                      }
                    >
                      <HabitStatsCard analysis={analysis} />
                    </div>
                  </>
                )}
              </div>
            </section>

            {expenseCount >= MIN_EXPENSES && <LearningsCard learnings={learnings} />}
          </>
        ) : null}
      </div>
    </RealtimeProvider>
  )
}
