'use client'

import { useState, useMemo } from 'react'
import { Header } from '@/components/layout/Header'
import { MonthPicker } from '@/components/shared/MonthPicker'
import { RecentTransactions } from '@/components/dashboard/RecentTransactions'
import { RealtimeProvider } from '@/components/dashboard/RealtimeProvider'
import { ErrorBanner, ListSkeleton } from '@/components/shared/StateFeedback'
import { useTransactions } from '@/hooks/useTransactions'
import { useAccounts } from '@/hooks/useAccounts'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { formatRupiah } from '@/lib/formatters'
import { ACCOUNT_LABELS } from '@/lib/constants'
import { AccountName } from '@/types'
import { TransactionFilterBar } from '@/components/transactions/TransactionFilterBar'
import { ExportModal } from '@/components/transactions/ExportModal'
import { AddTransactionModal } from '@/components/transactions/AddTransactionModal'
import { Download, Plus, Search, RotateCcw } from 'lucide-react'

export default function TransactionsPage() {
  const [date, setDate] = useState(new Date())
  const { transactions, loading, error, refetch } = useTransactions({ date, limit: 5000 })
  const { accounts } = useAccounts()
  const [showExportModal, setShowExportModal] = useState(false)
  const [showAddModal, setShowAddModal] = useState(false)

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
      <Header date={date} onDateChange={setDate} title="Transaksi" />

      <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-5 pb-20 lg:pb-10">
        {/* Toolbar — the page title already lives in the header */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <p className="text-slate-500 dark:text-slate-400 text-xs">
              Cari, filter, edit, atau unduh laporan transaksi
            </p>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition-all active:scale-95 whitespace-nowrap flex-shrink-0"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
              <span>Catat Transaksi</span>
            </button>
            <button
              type="button"
              onClick={() => setShowExportModal(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/60 text-slate-700 dark:text-slate-200 font-bold text-xs shadow-sm transition-all active:scale-95 whitespace-nowrap flex-shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Ekspor</span>
            </button>
            <div className="hidden md:block">
              <MonthPicker date={date} onChange={setDate} />
            </div>
          </div>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-2 gap-3">
          <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm">
            <CardContent className="p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mb-1">Total Pengeluaran</p>
              {isInitialLoading ? (
                <Skeleton className="h-7 w-32" />
              ) : (
                <p className="text-xl font-bold tabular-nums text-rose-600 dark:text-rose-400">{formatRupiah(totalExpense)}</p>
              )}
            </CardContent>
          </Card>
          <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm">
            <CardContent className="p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mb-1">Total Pemasukan</p>
              {isInitialLoading ? (
                <Skeleton className="h-7 w-32" />
              ) : (
                <p className="text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">{formatRupiah(totalIncome)}</p>
              )}
            </CardContent>
          </Card>
        </div>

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
          <div className="bg-white dark:bg-[#111827] rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm p-8 text-center">
            <div className="mx-auto mb-3 h-12 w-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
              <Search className="h-5 w-5 text-slate-400" />
            </div>
            <p className="text-slate-700 dark:text-slate-200 text-sm font-bold">Tidak ada transaksi yang cocok</p>
            <p className="text-slate-500 dark:text-slate-400 text-xs mt-1 mb-4">
              Coba ubah kata kunci atau longgarkan filter yang dipilih.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow transition-all active:scale-95"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Filter</span>
            </button>
          </div>
        ) : (
          <RecentTransactions
            transactions={filteredTransactions}
            title="Daftar Transaksi"
            onRefresh={refetch}
          />
        )}

        {/* Add Transaction Modal */}
        <AddTransactionModal
          open={showAddModal}
          onClose={() => setShowAddModal(false)}
          onSaved={refetch}
        />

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
