'use client'

import { useState, useMemo } from 'react'
import { PageHeader } from '@/components/shared/PageHeader'
import { MonthPicker } from '@/components/shared/MonthPicker'
import { StatRow } from '@/components/shared/StatRow'
import { RecentTransactions } from '@/components/dashboard/RecentTransactions'
import { RealtimeProvider } from '@/components/dashboard/RealtimeProvider'
import { EmptyState, ErrorBanner, ListSkeleton } from '@/components/shared/StateFeedback'
import { useQuickAdd } from '@/context/QuickAddContext'
import { useTransactions } from '@/hooks/useTransactions'
import { useAccounts } from '@/hooks/useAccounts'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { formatRupiah } from '@/lib/formatters'
import { ACCOUNT_LABELS } from '@/lib/constants'
import { AccountName } from '@/types'
import { TransactionFilterBar } from '@/components/transactions/TransactionFilterBar'
import { ExportModal } from '@/components/transactions/ExportModal'
import { Download, Plus, Search, RotateCcw } from 'lucide-react'

export default function TransactionsPage() {
  const [date, setDate] = useState(new Date())
  const { transactions, loading, error, refetch } = useTransactions({ date, limit: 5000 })
  const { accounts } = useAccounts()
  const [showExportModal, setShowExportModal] = useState(false)
  const openQuickAdd = useQuickAdd()

  // Filter States
  const [query, setQuery] = useState('')
  const [selectedAccount, setSelectedAccount] = useState('ALL')
  const [selectedCategory, setSelectedCategory] = useState('ALL')
  const [selectedFlow, setSelectedFlow] = useState('ALL')
  const [sortBy, setSortBy] = useState<'DATE_DESC' | 'DATE_ASC' | 'AMOUNT_DESC'>('DATE_DESC')

  const hasActiveFilter =
    query.trim() !== '' ||
    selectedAccount !== 'ALL' ||
    selectedCategory !== 'ALL' ||
    selectedFlow !== 'ALL'

  const resetFilters = () => {
    setQuery('')
    setSelectedAccount('ALL')
    setSelectedCategory('ALL')
    setSelectedFlow('ALL')
    setSortBy('DATE_DESC')
  }

  // Filtered & Sorted Transactions
  const filteredTransactions = useMemo(() => {
    const q = query.trim().toLowerCase()
    const qDigits = q.replace(/[^0-9]/g, '')

    return transactions
      .filter((tx) => {
        const amountText = String(Math.round(tx.amount ?? 0))
        const labelOf = (acc: string | null | undefined) =>
          acc ? ACCOUNT_LABELS[acc as AccountName] ?? acc : ''
        const accountText = [
          tx.source_account ?? '',
          labelOf(tx.source_account),
          tx.destination_account ?? '',
          labelOf(tx.destination_account),
        ]
          .join(' ')
          .toLowerCase()

        const matchesQuery =
          !q ||
          (tx.description && tx.description.toLowerCase().includes(q)) ||
          (tx.merchant_name && tx.merchant_name.toLowerCase().includes(q)) ||
          (tx.category && tx.category.toLowerCase().includes(q)) ||
          accountText.includes(q) ||
          (qDigits.length > 0 && amountText.includes(qDigits))

        const matchesAccount =
          selectedAccount === 'ALL' ||
          tx.source_account === selectedAccount ||
          tx.destination_account === selectedAccount

        const matchesCategory =
          selectedCategory === 'ALL' || tx.category === selectedCategory

        const matchesFlow =
          selectedFlow === 'ALL' || tx.flow_type === selectedFlow

        return matchesQuery && matchesAccount && matchesCategory && matchesFlow
      })
      .sort((a, b) => {
        if (sortBy === 'AMOUNT_DESC') return b.amount - a.amount
        const tA = new Date(a.transaction_date).getTime()
        const tB = new Date(b.transaction_date).getTime()
        return sortBy === 'DATE_DESC' ? tB - tA : tA - tB
      })
  }, [transactions, query, selectedAccount, selectedCategory, selectedFlow, sortBy])

  const totalExpense = filteredTransactions
    .filter((t) => t.flow_type === 'EXPENSE')
    .reduce((s, t) => s + t.amount, 0)
  const totalIncome = filteredTransactions
    .filter((t) => t.flow_type === 'INCOME')
    .reduce((s, t) => s + t.amount, 0)

  const isInitialLoading = loading && transactions.length === 0

  return (
    <RealtimeProvider>
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Transaksi"
          description="Cari, filter, edit, atau unduh laporan"
          actions={
            <>
              {/* Below lg the dock's + button does this */}
              <Button type="button" onClick={openQuickAdd} className="hidden rounded-lg shadow-none lg:inline-flex">
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Catat transaksi</span>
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
          month={<MonthPicker date={date} onChange={setDate} />}
        />

        {/* Totals for the rows currently listed */}
        <StatRow
          className="rounded-xl border border-border bg-card p-4 md:p-5"
          items={[
            {
              label: 'Total pengeluaran',
              value: isInitialLoading ? <Skeleton className="h-6 w-28" /> : formatRupiah(totalExpense),
              valueClassName: 'text-expense',
            },
            {
              label: 'Total pemasukan',
              value: isInitialLoading ? <Skeleton className="h-6 w-28" /> : formatRupiah(totalIncome),
              valueClassName: 'text-income',
            },
          ]}
        />

        {/* Filter Bar */}
        <TransactionFilterBar
          transactions={transactions}
          accounts={accounts}
          query={query}
          onQueryChange={setQuery}
          selectedAccount={selectedAccount}
          onAccountChange={setSelectedAccount}
          selectedCategory={selectedCategory}
          onCategoryChange={setSelectedCategory}
          selectedFlow={selectedFlow}
          onFlowChange={setSelectedFlow}
          sortBy={sortBy}
          onSortChange={setSortBy}
          onReset={resetFilters}
        />

        {/* Transactions List */}
        {error ? (
          <ErrorBanner message={error} onRetry={refetch} />
        ) : isInitialLoading ? (
          <ListSkeleton rows={6} />
        ) : filteredTransactions.length === 0 && hasActiveFilter ? (
          <EmptyState
            className="rounded-xl border border-border bg-card"
            icon={Search}
            title="Tidak ada transaksi yang cocok"
            description="Coba ubah kata kunci atau longgarkan filter yang dipilih."
            action={
              <Button type="button" variant="outline" onClick={resetFilters} className="rounded-lg shadow-none">
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Reset filter</span>
              </Button>
            }
          />
        ) : (
          <RecentTransactions
            transactions={filteredTransactions}
            title="Daftar transaksi"
            onRefresh={refetch}
          />
        )}

        {/* Export Modal */}
        <ExportModal
          open={showExportModal}
          onClose={() => setShowExportModal(false)}
          transactions={transactions}
          activeTransactions={hasActiveFilter ? filteredTransactions : undefined}
          activeFilterLabel={
            hasActiveFilter
              ? [
                  query.trim() ? `kata kunci "${query.trim()}"` : null,
                  selectedAccount !== 'ALL'
                    ? `dompet ${ACCOUNT_LABELS[selectedAccount as AccountName] ?? selectedAccount}`
                    : null,
                  selectedCategory !== 'ALL' ? `kategori ${selectedCategory}` : null,
                  selectedFlow !== 'ALL' ? `jenis ${selectedFlow}` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')
              : undefined
          }
        />
      </div>
    </RealtimeProvider>
  )
}
