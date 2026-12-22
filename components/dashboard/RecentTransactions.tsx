'use client'

import Link from 'next/link'
import { MoreHorizontal, Pencil, Receipt, Trash2, X } from 'lucide-react'
import type { Transaction } from '@/types'
import { CATEGORY_EMOJI } from '@/lib/constants'
import { formatRupiah, formatDateShort } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/shared/StateFeedback'
import { AMOUNT_STYLE, txTitle, walletLabel } from '@/components/transactions/transactionDisplay'
import { useTransactionActions } from '@/components/transactions/useTransactionActions'

interface Props {
  transactions: Transaction[]
  title?: string
  onRefresh?: () => void
  showActions?: boolean
  /** Adds a "Lihat semua" link to the header. */
  viewAllHref?: string
  /** Active filter shown as a removable chip, e.g. "12 Des". */
  filterLabel?: string
  onClearFilter?: () => void
}

const ICON_BUTTON =
  'flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-2'

export function RecentTransactions({
  transactions,
  title = 'Transaksi terbaru',
  onRefresh,
  showActions = true,
  viewAllHref,
  filterLabel,
  onClearFilter,
}: Props) {
  const { deletingId, onEdit, onDelete, onOpenMenu, dialogs } = useTransactionActions(onRefresh)

  return (
    <>
      <section aria-label={title} className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border px-4 py-4 md:px-5">
          <h2 className="text-base font-semibold text-foreground">{title}</h2>
          {filterLabel ? (
            <button
              type="button"
              onClick={onClearFilter}
              aria-label={`Hapus filter tanggal ${filterLabel}`}
              className="-my-2 inline-flex h-11 items-center gap-1.5 rounded-lg bg-surface-2 px-3 text-sm font-medium tabular-nums text-foreground transition-colors hover:bg-accent md:-my-1 md:h-8"
            >
              {filterLabel}
              <X className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            </button>
          ) : null}
          <span className="ml-auto text-xs tabular-nums text-muted-foreground" aria-live="polite">
            {transactions.length} transaksi
          </span>
          {viewAllHref && (
            <Link
              href={viewAllHref}
              className="-my-2 rounded-lg py-3 text-sm font-semibold text-primary hover:underline"
            >
              Lihat semua<span className="sr-only"> transaksi</span>
            </Link>
          )}
        </div>

        {transactions.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title={filterLabel ? `Tidak ada transaksi pada ${filterLabel}` : 'Belum ada transaksi'}
            description={
              filterLabel
                ? 'Pilih tanggal lain atau hapus filter.'
                : 'Transaksi yang kamu catat akan muncul di sini.'
            }
            action={
              filterLabel ? (
                <Button type="button" variant="outline" onClick={onClearFilter} className="rounded-lg shadow-none">
                  Hapus filter
                </Button>
              ) : undefined
            }
          />
        ) : (
          <ul className="divide-y divide-border">
            {transactions.map((txn) => {
              const amount = AMOUNT_STYLE[txn.flow_type]
              return (
                <li
                  key={txn.id}
                  className={cn(
                    'flex items-center gap-3 py-3 pl-4 transition-colors hover:bg-surface-2/60 md:pl-5',
                    showActions ? 'pr-1 sm:pr-3' : 'pr-4 md:pr-5',
                    deletingId === txn.id && 'pointer-events-none opacity-40'
                  )}
                >
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-base"
                    aria-hidden="true"
                  >
                    {CATEGORY_EMOJI[txn.category] ?? '📦'}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="truncate text-sm font-medium text-foreground">{txTitle(txn)}</p>
                      <p className={cn('shrink-0 text-right text-sm font-semibold tabular-nums', amount.className)}>
                        {amount.sign}
                        {formatRupiah(txn.amount)}
                      </p>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {txn.category} · {walletLabel(txn)} ·{' '}
                      <span className="whitespace-nowrap tabular-nums">{formatDateShort(txn.transaction_date)}</span>
                    </p>
                  </div>

                  {showActions && (
                    <>
                      {/* Desktop: direct edit / delete */}
                      <div className="hidden shrink-0 items-center sm:flex">
                        <button
                          type="button"
                          onClick={() => onEdit(txn)}
                          title="Edit transaksi"
                          aria-label={`Edit transaksi ${txTitle(txn)}`}
                          className={cn(ICON_BUTTON, 'hover:text-foreground')}
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(txn)}
                          title="Hapus transaksi"
                          aria-label={`Hapus transaksi ${txTitle(txn)}`}
                          className={cn(ICON_BUTTON, 'hover:text-expense')}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>

                      {/* Mobile: single 44x44 overflow menu → action sheet */}
                      <button
                        type="button"
                        onClick={() => onOpenMenu(txn)}
                        aria-label={`Aksi untuk transaksi ${txTitle(txn)}`}
                        className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-2 sm:hidden"
                      >
                        <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
                      </button>
                    </>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {dialogs}
    </>
  )
}
