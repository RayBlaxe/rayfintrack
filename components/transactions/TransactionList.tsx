'use client'

import { useMemo } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import type { Transaction } from '@/types'
import { isBalanceAdjustment } from '@/lib/constants'
import { formatDateShort, formatDayLabel, formatRupiah } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  AMOUNT_STYLE,
  recordedTime,
  txTitle,
  walletLabel,
} from '@/components/transactions/transactionDisplay'
import { useTransactionActions } from '@/components/transactions/useTransactionActions'

interface Props {
  /** Filtered and sorted rows. */
  transactions: Transaction[]
  /** Off when the order isn't chronological; rows then show their own date. */
  groupByDate: boolean
  emojiMap: Record<string, string>
  /** How many rows to render. Day totals always cover the whole day. */
  visibleCount: number
  onLoadMore: () => void
  onRefresh: () => void
}

interface DayGroup {
  /** YYYY-MM-DD, or null for one ungrouped list. */
  date: string | null
  expense: number
  income: number
  rows: Transaction[]
}

const ICON_BUTTON =
  'flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-2'
const DAY_HEADER = 'sticky top-[env(safe-area-inset-top,0px)] z-10 border-b border-border bg-surface-2'

function groupTransactions(transactions: Transaction[], groupByDate: boolean): DayGroup[] {
  if (!groupByDate) return [{ date: null, expense: 0, income: 0, rows: transactions }]
  const groups = new Map<string, DayGroup>()
  for (const txn of transactions) {
    let group = groups.get(txn.transaction_date)
    if (!group) {
      group = { date: txn.transaction_date, expense: 0, income: 0, rows: [] }
      groups.set(txn.transaction_date, group)
    }
    if (!isBalanceAdjustment(txn)) {
      if (txn.flow_type === 'EXPENSE') group.expense += txn.amount
      if (txn.flow_type === 'INCOME') group.income += txn.amount
    }
    group.rows.push(txn)
  }
  return Array.from(groups.values())
}

function takeRows(groups: DayGroup[], count: number): DayGroup[] {
  const visible: DayGroup[] = []
  let left = count
  for (const group of groups) {
    if (left <= 0) break
    visible.push({ ...group, rows: group.rows.slice(0, left) })
    left -= group.rows.length
  }
  return visible
}

/** Category plus whatever the title doesn't already say. */
function detailLine(txn: Transaction): string {
  const title = txTitle(txn)
  return [txn.category, txn.subcategory, txn.description]
    .filter((part, index, parts) => part && part !== title && parts.indexOf(part) === index)
    .join(' · ')
}

/** Money in and out of a day. Transfers and balance adjustments don't count toward either. */
function DayTotal({ expense, income }: { expense: number; income: number }) {
  return (
    <span className="flex justify-end gap-3 text-xs font-medium tabular-nums">
      <span className="sr-only">Total:</span>
      {income > 0 && <span className="text-income">+{formatRupiah(income)}</span>}
      {expense > 0 && <span className="text-expense">−{formatRupiah(expense)}</span>}
      {income === 0 && expense === 0 && <span className="text-muted-foreground">{formatRupiah(0)}</span>}
    </span>
  )
}

function CategoryIcon({ emoji }: { emoji?: string }) {
  return (
    <span
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-base"
      aria-hidden="true"
    >
      {emoji ?? '📦'}
    </span>
  )
}

function Amount({ txn, className }: { txn: Transaction; className?: string }) {
  const style = AMOUNT_STYLE[txn.flow_type]
  return (
    <span className={cn('whitespace-nowrap text-sm font-semibold tabular-nums', style.className, className)}>
      {style.sign}
      {formatRupiah(txn.amount)}
    </span>
  )
}

/** Month list: a table from md, tappable rows below it. */
export function TransactionList({
  transactions,
  groupByDate,
  emojiMap,
  visibleCount,
  onLoadMore,
  onRefresh,
}: Props) {
  const { deletingId, onEdit, onDelete, onOpenMenu, dialogs } = useTransactionActions(onRefresh)
  const groups = useMemo(() => groupTransactions(transactions, groupByDate), [transactions, groupByDate])
  const visibleGroups = takeRows(groups, visibleCount)
  const shown = Math.min(visibleCount, transactions.length)

  return (
    <>
      {/* overflow-clip rounds the corners without breaking the sticky headers */}
      <section aria-label="Daftar transaksi" className="overflow-clip rounded-xl border border-border bg-card">
        {/* Desktop */}
        <table className="hidden w-full table-fixed border-separate border-spacing-0 text-left md:table">
          <thead>
            <tr className="text-xs text-muted-foreground [&>th]:border-b [&>th]:border-border [&>th]:py-3 [&>th]:font-medium">
              <th scope="col" className="pl-5 pr-3">
                Deskripsi
              </th>
              <th scope="col" className="w-[26%] px-3">
                Dompet
              </th>
              <th scope="col" className="w-44 px-3 text-right">
                Jumlah
              </th>
              <th scope="col" className="w-24 pr-4">
                <span className="sr-only">Aksi</span>
              </th>
            </tr>
          </thead>
          {visibleGroups.map((group) => (
            <tbody key={group.date ?? 'all'} className="[&:last-child>tr:last-child>td]:border-b-0">
              {group.date && (
                <tr>
                  <th
                    scope="rowgroup"
                    className={cn(DAY_HEADER, 'py-2 pl-5 pr-3 text-xs font-semibold text-foreground')}
                  >
                    {formatDayLabel(group.date)}
                  </th>
                  <td colSpan={2} className={cn(DAY_HEADER, 'px-3 py-2')}>
                    <DayTotal expense={group.expense} income={group.income} />
                  </td>
                  <td className={DAY_HEADER} />
                </tr>
              )}
              {group.rows.map((txn) => {
                const title = txTitle(txn)
                const detail = [detailLine(txn), group.date ? null : formatDateShort(txn.transaction_date)]
                  .filter(Boolean)
                  .join(' · ')
                return (
                  <tr
                    key={txn.id}
                    className={cn(
                      'transition-colors hover:bg-surface-2/60 [&>td]:border-b [&>td]:border-border',
                      deletingId === txn.id && 'pointer-events-none opacity-40'
                    )}
                  >
                    <td className="py-3 pl-5 pr-3">
                      <div className="flex items-center gap-3">
                        <CategoryIcon emoji={emojiMap[txn.category]} />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground" title={title}>
                            {title}
                          </p>
                          {detail && <p className="mt-0.5 truncate text-xs text-muted-foreground">{detail}</p>}
                        </div>
                      </div>
                    </td>
                    <td className="truncate px-3 py-3 text-sm text-muted-foreground" title={walletLabel(txn)}>
                      {walletLabel(txn)}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <Amount txn={txn} />
                    </td>
                    <td className="py-3 pr-4">
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => onEdit(txn)}
                          title="Edit transaksi"
                          aria-label={`Edit transaksi ${title}`}
                          className={cn(ICON_BUTTON, 'hover:text-foreground')}
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(txn)}
                          title="Hapus transaksi"
                          aria-label={`Hapus transaksi ${title}`}
                          className={cn(ICON_BUTTON, 'hover:text-expense')}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          ))}
        </table>

        {/* Mobile: tapping a row opens its edit / delete sheet */}
        <div className="md:hidden">
          {visibleGroups.map((group) => (
            <div key={group.date ?? 'all'} className="border-b border-border last:border-b-0">
              {group.date && (
                <div className={cn(DAY_HEADER, 'flex items-center justify-between gap-3 px-4 py-2')}>
                  <h2 className="shrink-0 text-xs font-semibold text-foreground">{formatDayLabel(group.date)}</h2>
                  <DayTotal expense={group.expense} income={group.income} />
                </div>
              )}
              <ul className="divide-y divide-border">
                {group.rows.map((txn) => {
                  const when = group.date ? recordedTime(txn) : formatDateShort(txn.transaction_date)
                  return (
                    <li key={txn.id}>
                      <button
                        type="button"
                        onClick={() => onOpenMenu(txn)}
                        aria-haspopup="dialog"
                        className={cn(
                          'flex w-full items-center gap-3 px-4 py-3 text-left transition-colors focus-visible:-outline-offset-2 active:bg-surface-2/60',
                          deletingId === txn.id && 'pointer-events-none opacity-40'
                        )}
                      >
                        <CategoryIcon emoji={emojiMap[txn.category]} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-foreground">{txTitle(txn)}</span>
                          <span className="sr-only">{txn.category}</span>
                          <span className="mt-0.5 block truncate text-xs tabular-nums text-muted-foreground">
                            {[txn.subcategory, walletLabel(txn), when].filter(Boolean).join(' · ')}
                          </span>
                        </span>
                        <Amount txn={txn} className="shrink-0" />
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>

        {shown < transactions.length && (
          <div className="flex flex-col items-center gap-2 border-t border-border p-4">
            <p className="text-xs tabular-nums text-muted-foreground">
              Menampilkan {shown} dari {transactions.length}
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={onLoadMore}
              className="h-11 rounded-lg shadow-none md:h-10"
            >
              Muat lebih banyak
            </Button>
          </div>
        )}
      </section>

      {dialogs}
    </>
  )
}
