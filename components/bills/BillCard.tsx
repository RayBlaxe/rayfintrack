'use client'

import { CheckCheck, Loader2, Pencil, Trash2 } from 'lucide-react'
import { BillWithMeta } from '@/types'
import { ACCOUNT_LABELS, BILL_CYCLE_LABELS, BILL_TYPE_META } from '@/lib/constants'
import { formatDateShort, formatRupiah } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { ProviderLogo } from './ProviderLogo'

interface BillCardProps {
  bill: BillWithMeta
  onPay?: (bill: BillWithMeta) => void
  onEdit?: (bill: BillWithMeta) => void
  onDelete?: (bill: BillWithMeta) => void
  deleting?: boolean
}

export function getDueBadgeMeta(bill: BillWithMeta): { label: string; className: string } {
  if (bill.status === 'PAUSED') {
    return { label: 'Dijeda', className: 'bg-surface-2 text-muted-foreground ring-border font-medium' }
  }

  if (bill.status === 'DONE') {
    return { label: 'Selesai', className: 'bg-income/10 text-income ring-income/25 font-medium' }
  }

  if (bill.daysUntilDue < 0) {
    return {
      label: `Terlambat ${Math.abs(bill.daysUntilDue)} hari`,
      className: 'bg-expense/10 text-expense ring-expense/30 font-semibold',
    }
  }

  if (bill.daysUntilDue === 0) {
    return { label: 'Hari ini', className: 'bg-warning/15 text-warning ring-warning/40 font-semibold' }
  }

  if (bill.daysUntilDue <= 7) {
    return {
      label: `${bill.daysUntilDue} hari lagi`,
      className: 'bg-warning/10 text-warning ring-warning/25 font-medium',
    }
  }

  return {
    label: formatDateShort(bill.due_date.slice(0, 10)),
    className: 'bg-surface-2 text-muted-foreground ring-border font-medium',
  }
}

/** One bill as a list row. The surrounding card and dividers belong to the list. */
export function BillCard({ bill, onPay, onEdit, onDelete, deleting = false }: BillCardProps) {
  const dueBadge = getDueBadgeMeta(bill)
  const accountLabel = bill.source_account
    ? ACCOUNT_LABELS[bill.source_account] ?? bill.source_account
    : null
  const details = [
    bill.provider !== bill.name ? bill.provider : null,
    BILL_TYPE_META[bill.bill_type].label,
    BILL_CYCLE_LABELS[bill.cycle],
    accountLabel,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <div className="flex flex-col gap-3 px-4 py-4 md:flex-row md:items-center md:px-5">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <ProviderLogo provider={bill.provider} label={bill.name} size="md" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-sm font-semibold text-foreground">{bill.name}</p>
            {bill.autopay && (
              <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-income">
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Autopay
              </span>
            )}
          </div>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{details}</p>
        </div>

        <div className="shrink-0 text-right">
          <p className="whitespace-nowrap text-sm font-semibold tabular-nums text-foreground">
            {formatRupiah(bill.amount)}
          </p>
          <span
            className={cn(
              'mt-1 inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs ring-1 ring-inset',
              dueBadge.className
            )}
          >
            {dueBadge.label}
          </span>
        </div>
      </div>

      {/* Always visible: hover-only actions can't be discovered or reached by touch */}
      <div className="flex shrink-0 items-center justify-end gap-1 md:w-44">
        {onPay && bill.status !== 'DONE' && (
          <Button
            type="button"
            onClick={() => onPay(bill)}
            disabled={deleting}
            aria-label={`Bayar ${bill.name}`}
            className="h-11 flex-1 rounded-lg px-4 shadow-none md:h-9 md:flex-none"
          >
            Bayar
          </Button>
        )}
        {onEdit && (
          <button
            type="button"
            onClick={() => onEdit(bill)}
            disabled={deleting}
            aria-label={`Edit ${bill.name}`}
            className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground disabled:opacity-50 md:h-9 md:w-9"
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
        {onDelete && (
          <button
            type="button"
            onClick={() => onDelete(bill)}
            disabled={deleting}
            aria-label={`Hapus ${bill.name}`}
            className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-expense/10 hover:text-expense disabled:opacity-50 md:h-9 md:w-9"
          >
            {deleting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        )}
      </div>
    </div>
  )
}
