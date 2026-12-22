'use client'

import React, { useMemo } from 'react'
import { Search, RotateCcw } from 'lucide-react'
import { Account, Transaction, FlowType, AccountName } from '@/types'
import { ACCOUNT_LABELS, CATEGORY_EMOJI } from '@/lib/constants'

interface Props {
  transactions: Transaction[]
  accounts: Account[]
  query: string
  onQueryChange: (q: string) => void
  selectedAccount: string
  onAccountChange: (acc: string) => void
  selectedCategory: string
  onCategoryChange: (cat: string) => void
  selectedFlow: string
  onFlowChange: (flow: string) => void
  sortBy: 'DATE_DESC' | 'DATE_ASC' | 'AMOUNT_DESC'
  onSortChange: (sort: 'DATE_DESC' | 'DATE_ASC' | 'AMOUNT_DESC') => void
  onReset: () => void
}

const SELECT_CLASS =
  'h-11 max-w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground md:h-9'

export function TransactionFilterBar({
  transactions,
  accounts,
  query,
  onQueryChange,
  selectedAccount,
  onAccountChange,
  selectedCategory,
  onCategoryChange,
  selectedFlow,
  onFlowChange,
  sortBy,
  onSortChange,
  onReset,
}: Props) {
  const isFiltered =
    query.trim() !== '' ||
    selectedAccount !== 'ALL' ||
    selectedCategory !== 'ALL' ||
    selectedFlow !== 'ALL' ||
    sortBy !== 'DATE_DESC'

  // Wallets owned by the user + any legacy account name still present in the
  // month's transactions (so orphaned rows remain filterable).
  const availableAccounts = useMemo(() => {
    const set = new Set<string>()
    for (const a of accounts) set.add(a.account_name)
    for (const t of transactions) {
      if (t.source_account) set.add(t.source_account)
      if (t.destination_account) set.add(t.destination_account)
    }
    return Array.from(set).sort()
  }, [accounts, transactions])

  const availableCategories = useMemo(() => {
    const set = new Set<string>()
    for (const t of transactions) {
      if (t.category) set.add(t.category)
    }
    return Array.from(set).sort()
  }, [transactions])

  return (
    <div className="space-y-3">
      {/* Search Input */}
      <div className="relative">
        <Search
          className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          aria-label="Cari transaksi"
          placeholder="Cari deskripsi, merchant, kategori, nominal, dompet..."
          className="h-11 w-full rounded-lg border border-border bg-card pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground"
        />
      </div>

      {/* Filter Row */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Flow Type */}
        <select
          aria-label="Filter arus kas"
          value={selectedFlow}
          onChange={(e) => onFlowChange(e.target.value)}
          className={SELECT_CLASS}
        >
          <option value="ALL">Semua Arus Kas</option>
          <option value="EXPENSE">💸 Pengeluaran</option>
          <option value="INCOME">💰 Pemasukan</option>
          <option value="TRANSFER_INTERNAL">🔄 Transfer Internal</option>
        </select>

        {/* Account */}
        <select
          aria-label="Filter dompet"
          value={selectedAccount}
          onChange={(e) => onAccountChange(e.target.value)}
          className={SELECT_CLASS}
        >
          <option value="ALL">Semua Akun / Dompet</option>
          {availableAccounts.map((acc) => (
            <option key={acc} value={acc}>
              {ACCOUNT_LABELS[acc] ?? acc}
            </option>
          ))}
        </select>

        {/* Category */}
        <select
          aria-label="Filter kategori"
          value={selectedCategory}
          onChange={(e) => onCategoryChange(e.target.value)}
          className={SELECT_CLASS}
        >
          <option value="ALL">Semua Kategori</option>
          {availableCategories.map((cat) => (
            <option key={cat} value={cat}>
              {CATEGORY_EMOJI[cat] ?? '📦'} {cat}
            </option>
          ))}
        </select>

        {/* Sorting */}
        <select
          aria-label="Urutkan"
          value={sortBy}
          onChange={(e) => onSortChange(e.target.value as 'DATE_DESC' | 'DATE_ASC' | 'AMOUNT_DESC')}
          className={SELECT_CLASS}
        >
          <option value="DATE_DESC">Terbaru</option>
          <option value="DATE_ASC">Terlama</option>
          <option value="AMOUNT_DESC">Nominal Terbesar</option>
        </select>

        {/* Reset Filter Button */}
        {isFiltered && (
          <button
            onClick={onReset}
            type="button"
            className="flex h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground md:h-9"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Reset</span>
          </button>
        )}
      </div>
    </div>
  )
}
