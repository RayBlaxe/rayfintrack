'use client'

import { Suspense, useState, useMemo } from 'react'
import { useSearchParams } from 'next/navigation'
import { PageHeader } from '@/components/shared/PageHeader'
import { MonthPicker } from '@/components/shared/MonthPicker'
import { StatRow } from '@/components/shared/StatRow'
import { RealtimeProvider } from '@/components/dashboard/RealtimeProvider'
import { EmptyState, ErrorBanner, ListSkeleton } from '@/components/shared/StateFeedback'
import { useQuickAdd } from '@/context/QuickAddContext'
import { useTransactions } from '@/hooks/useTransactions'
import { useAccounts } from '@/hooks/useAccounts'
import { useCategories } from '@/hooks/useCategories'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { excludeBalanceAdjustments } from '@/lib/constants'
import { formatMonthYear, formatRupiah } from '@/lib/formatters'
import { TransactionFilterBar } from '@/components/transactions/TransactionFilterBar'
import { TransactionList } from '@/components/transactions/TransactionList'
import {
  DEFAULT_FILTERS,
  applyTransactionFilters,
  filtersFromParams,
  getActiveFilters,
  monthFromParams,
  type TransactionFilters,
} from '@/components/transactions/transactionFilters'
import { ExportModal } from '@/components/transactions/ExportModal'
import { Download, Plus, Receipt, RotateCcw, Search } from 'lucide-react'

/** Rows rendered at first and added by each "Muat lebih banyak". */
const PAGE_SIZE = 50

const PAGE_TITLE = 'Transaksi'
const PAGE_DESCRIPTION = 'Cari, filter, edit, atau unduh laporan'

export default function TransactionsPage() {
  return (
    // useSearchParams needs a boundary for the static build.
    <Suspense fallback={<TransactionsFallback />}>
      <TransactionsRoute />
    </Suspense>
  )
}

function TransactionsFallback() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={PAGE_TITLE} description={PAGE_DESCRIPTION} />
      <ListSkeleton rows={6} />
    </div>
  )
}

/** ?type=, ?category= and ?month= set the starting filters; following another link starts over. */
function TransactionsRoute() {
  const params = useSearchParams()
  return (
    <TransactionsView
      key={params.toString()}
      initialDate={monthFromParams(params)}
      initialFilters={filtersFromParams(params)}
    />
  )
}

interface ViewProps {
  initialDate: Date
  initialFilters: TransactionFilters
}

function TransactionsView({ initialDate, initialFilters }: ViewProps) {
  const [date, setDate] = useState(initialDate)
  const { transactions, monthPending, error, refetch } = useTransactions({ date, limit: 5000 })
  const { accounts } = useAccounts()
  const { emojiMap } = useCategories()
  const [showExportModal, setShowExportModal] = useState(false)
  const [filters, setFilters] = useState<TransactionFilters>(initialFilters)
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const openQuickAdd = useQuickAdd()

  const changeMonth = (next: Date) => {
    setDate(next)
    setVisibleCount(PAGE_SIZE)
  }
  const changeFilters = (next: TransactionFilters) => {
    setFilters(next)
    setVisibleCount(PAGE_SIZE)
  }
  const resetFilters = () => changeFilters(DEFAULT_FILTERS)

  const activeFilters = getActiveFilters(filters)
  const hasActiveFilter = activeFilters.length > 0

  const filteredTransactions = useMemo(
    () => applyTransactionFilters(transactions, filters),
    [transactions, filters]
  )

  // Balance adjustments stay in the list but not in the totals.
  const countedTransactions = excludeBalanceAdjustments(filteredTransactions)
  const hasAdjustments = countedTransactions.length < filteredTransactions.length

  const totalExpense = countedTransactions
    .filter((t) => t.flow_type === 'EXPENSE')
    .reduce((s, t) => s + t.amount, 0)
  const totalIncome = countedTransactions
    .filter((t) => t.flow_type === 'INCOME')
    .reduce((s, t) => s + t.amount, 0)

  // After an error the rows may still belong to another month, so show no totals.
  const renderTotal = (total: number) =>
    monthPending ? <Skeleton className="h-6 w-28" /> : error ? '–' : formatRupiah(total)

  return (
    <RealtimeProvider>
      <div className="flex flex-col gap-6">
        <PageHeader
          title={PAGE_TITLE}
          description={PAGE_DESCRIPTION}
          actions={
            <>
              {/* Below lg the dock's + button does this */}
              <Button type="button" onClick={openQuickAdd} className="hidden rounded-lg shadow-none lg:inline-flex">
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Tambah transaksi</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowExportModal(true)}
                className="h-11 rounded-lg shadow-none md:h-10"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Ekspor</span>
              </Button>
            </>
          }
          month={<MonthPicker date={date} onChange={changeMonth} />}
        />

        {/* Totals for all rows matching the filters */}
        <div className="rounded-xl border border-border bg-card p-4 md:p-5">
          <StatRow
            items={[
              { label: 'Total pengeluaran', value: renderTotal(totalExpense), valueClassName: 'text-expense' },
              { label: 'Total pemasukan', value: renderTotal(totalIncome), valueClassName: 'text-income' },
            ]}
          />
          {hasAdjustments && !monthPending && !error && (
            <p className="mt-3 border-t border-border pt-3 text-xs text-muted-foreground">
              Penyesuaian saldo tetap tampil di daftar, tetapi tidak dihitung dalam total.
            </p>
          )}
        </div>

        <div className="flex flex-col gap-3">
          <TransactionFilterBar
            transactions={transactions}
            accounts={accounts}
            emojiMap={emojiMap}
            filters={filters}
            onChange={changeFilters}
            resultCount={filteredTransactions.length}
            loading={monthPending}
          />

          {monthPending ? (
            <ListSkeleton rows={6} />
          ) : error ? (
            <ErrorBanner message={error} onRetry={refetch} />
          ) : filteredTransactions.length > 0 ? (
            <TransactionList
              transactions={filteredTransactions}
              groupByDate={filters.sort !== 'AMOUNT_DESC'}
              emojiMap={emojiMap}
              visibleCount={visibleCount}
              onLoadMore={() => setVisibleCount((count) => count + PAGE_SIZE)}
              onRefresh={refetch}
            />
          ) : hasActiveFilter ? (
            <EmptyState
              className="rounded-xl border border-border bg-card"
              icon={Search}
              title="Tidak ada transaksi yang cocok"
              description="Coba ubah kata kunci atau longgarkan filter yang dipilih."
              action={
                <Button type="button" variant="outline" onClick={resetFilters} className="h-11 rounded-lg shadow-none md:h-10">
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>Reset filter</span>
                </Button>
              }
            />
          ) : (
            <EmptyState
              className="rounded-xl border border-border bg-card"
              icon={Receipt}
              title={`Belum ada transaksi di ${formatMonthYear(date)}`}
              description="Transaksi yang kamu catat akan muncul di sini."
              action={
                <Button type="button" onClick={openQuickAdd} className="h-11 rounded-lg shadow-none md:h-10">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Tambah transaksi</span>
                </Button>
              }
            />
          )}
        </div>

        <ExportModal
          open={showExportModal}
          onClose={() => setShowExportModal(false)}
          transactions={transactions}
          activeTransactions={hasActiveFilter ? filteredTransactions : undefined}
          activeFilterLabel={hasActiveFilter ? activeFilters.map((f) => f.label).join(' · ') : undefined}
        />
      </div>
    </RealtimeProvider>
  )
}
