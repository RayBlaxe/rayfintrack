'use client'

import React, { useMemo, useState } from 'react'
import { RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react'
import { Account, Transaction } from '@/types'
import { INTERNAL_CATEGORIES } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { FIELD_CLASS, FormField } from '@/components/shared/FormDialog'
import { FLOW_LABELS, accountLabel } from '@/components/transactions/transactionDisplay'
import {
  DEFAULT_FILTERS,
  getActiveFilters,
  type TransactionFilters,
} from '@/components/transactions/transactionFilters'

interface Props {
  /** All rows of the month; the category and wallet options come from them. */
  transactions: Transaction[]
  accounts: Account[]
  emojiMap: Record<string, string>
  filters: TransactionFilters
  onChange: (filters: TransactionFilters) => void
  resultCount: number
  loading?: boolean
}

type SelectFilters = Omit<TransactionFilters, 'query'>

interface SelectConfig {
  key: keyof SelectFilters
  label: string
  options: { value: string; label: string }[]
}

const SORT_OPTIONS = [
  { value: 'DATE_DESC', label: 'Terbaru' },
  { value: 'DATE_ASC', label: 'Terlama' },
  { value: 'AMOUNT_DESC', label: 'Nominal terbesar' },
]

const FLOW_OPTIONS = Object.entries(FLOW_LABELS).map(([value, label]) => ({ value, label }))

function uniqueSorted(values: (string | null)[]): string[] {
  return Array.from(new Set(values.filter((v): v is string => Boolean(v) && v !== 'ALL'))).sort()
}

function renderOptions(options: SelectConfig['options']) {
  return options.map((option) => (
    <option key={option.value} value={option.value}>
      {option.label}
    </option>
  ))
}

export function TransactionFilterBar({
  transactions,
  accounts,
  emojiMap,
  filters,
  onChange,
  resultCount,
  loading = false,
}: Props) {
  // Choices made in the mobile sheet; they only take effect on "Terapkan".
  const [draft, setDraft] = useState<SelectFilters | null>(null)

  const activeFilters = getActiveFilters(filters)
  const canReset = activeFilters.length > 0 || filters.sort !== DEFAULT_FILTERS.sort
  const sheetFilterCount = activeFilters.filter((f) => f.key !== 'query').length

  const selects = useMemo<SelectConfig[]>(() => {
    // The selected value stays listed even when this month has no such rows,
    // so the control never claims "Semua" while a filter is on.
    const categories = uniqueSorted([
      ...transactions.map((t) => t.category).filter((name) => !INTERNAL_CATEGORIES.includes(name)),
      filters.category,
    ])
    // Wallets owned by the user + any legacy account name still present in the
    // month's transactions (so orphaned rows remain filterable).
    const wallets = uniqueSorted([
      ...accounts.map((a) => a.account_name),
      ...transactions.flatMap((t) => [t.source_account, t.destination_account]),
      filters.account,
    ])
    return [
      { key: 'flow', label: 'Jenis', options: [{ value: 'ALL', label: 'Semua jenis' }, ...FLOW_OPTIONS] },
      {
        key: 'category',
        label: 'Kategori',
        options: [
          { value: 'ALL', label: 'Semua kategori' },
          ...categories.map((name) => ({ value: name, label: `${emojiMap[name] ?? '📦'} ${name}` })),
        ],
      },
      {
        key: 'account',
        label: 'Dompet',
        options: [
          { value: 'ALL', label: 'Semua dompet' },
          ...wallets.map((name) => ({ value: name, label: accountLabel(name) })),
        ],
      },
      { key: 'sort', label: 'Urutkan', options: SORT_OPTIONS },
    ]
  }, [transactions, accounts, emojiMap, filters.category, filters.account])

  const openSheet = () => {
    const { query: _query, ...rest } = filters
    setDraft(rest)
  }

  const applyDraft = (e: React.FormEvent) => {
    e.preventDefault()
    if (draft) onChange({ ...filters, ...draft })
    setDraft(null)
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 md:basis-full xl:basis-0">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={filters.query}
            onChange={(e) => onChange({ ...filters, query: e.target.value })}
            aria-label="Cari transaksi"
            placeholder="Cari deskripsi, nominal, dompet..."
            className={cn(FIELD_CLASS, 'pl-9 md:h-10')}
          />
        </div>

        {/* Desktop: inline controls */}
        {selects.map(({ key, label, options }) => (
          <select
            key={key}
            aria-label={key === 'sort' ? label : `Filter ${label.toLowerCase()}`}
            value={filters[key]}
            onChange={(e) => onChange({ ...filters, [key]: e.target.value })}
            className={cn(FIELD_CLASS, 'hidden h-10 w-auto max-w-44 truncate md:block')}
          >
            {renderOptions(options)}
          </select>
        ))}

        {/* Mobile: the same controls in a bottom sheet */}
        <Button
          type="button"
          variant="outline"
          onClick={openSheet}
          aria-haspopup="dialog"
          className="h-11 rounded-lg bg-card shadow-none md:hidden"
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          Filter
          {sheetFilterCount > 0 && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs tabular-nums text-primary-foreground">
              {sheetFilterCount}
              <span className="sr-only"> filter aktif</span>
            </span>
          )}
        </Button>
      </div>

      <div className="flex min-h-8 flex-wrap items-center gap-2">
        <p className="mr-1 text-xs tabular-nums text-muted-foreground" aria-live="polite">
          {loading
            ? 'Memuat transaksi...'
            : activeFilters.length > 0
            ? `${resultCount} dari ${transactions.length} transaksi`
            : `${resultCount} transaksi`}
        </p>
        {activeFilters.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            onClick={() => onChange({ ...filters, [key]: DEFAULT_FILTERS[key] })}
            aria-label={`Hapus filter ${label}`}
            className="inline-flex h-11 min-w-0 max-w-full items-center gap-1.5 rounded-lg bg-surface-2 px-3 text-xs font-medium text-foreground transition-colors hover:bg-accent md:h-8"
          >
            <span className="truncate">{label}</span>
            <X className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          </button>
        ))}
        {canReset && (
          <button
            type="button"
            onClick={() => onChange(DEFAULT_FILTERS)}
            className="inline-flex h-11 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground md:h-8"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </button>
        )}
      </div>

      <Sheet open={draft !== null} onOpenChange={(open) => !open && setDraft(null)}>
        {draft && (
          <SheetContent title="Filter transaksi">
            <form onSubmit={applyDraft} className="space-y-4 p-2">
              {selects.map(({ key, label, options }) => (
                <FormField key={key} label={label}>
                  <select
                    value={draft[key]}
                    onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                    className={FIELD_CLASS}
                  >
                    {renderOptions(options)}
                  </select>
                </FormField>
              ))}
              <div className="flex gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    const { query: _query, ...defaults } = DEFAULT_FILTERS
                    setDraft(defaults)
                  }}
                  className="h-11 rounded-lg shadow-none"
                >
                  Reset
                </Button>
                <Button type="submit" className="h-11 flex-1 rounded-lg shadow-none">
                  Terapkan
                </Button>
              </div>
            </form>
          </SheetContent>
        )}
      </Sheet>
    </div>
  )
}
