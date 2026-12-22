'use client'

import { CheckCheck, Pencil, Trash2 } from 'lucide-react'
import { BillWithMeta } from '@/types'
import { ACCOUNT_LABELS, BILL_CYCLE_LABELS, BILL_TYPE_META } from '@/lib/constants'
import { formatDateShort, formatRupiah } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { ProviderLogo } from './ProviderLogo'

interface BillCardProps {
  bill: BillWithMeta
  onPay: (bill: BillWithMeta) => void
  onEdit: (bill: BillWithMeta) => void
  onDelete: (bill: BillWithMeta) => void
}

/** What stands out about a bill right now; null when its due date says enough. */
export function getDueStatus(bill: BillWithMeta): { label: string; className: string } | null {
  if (bill.status === 'PAUSED') return { label: 'Dijeda', className: 'text-muted-foreground' }
  if (bill.status === 'DONE') return { label: 'Selesai', className: 'text-income' }
  if (bill.daysUntilDue < 0) {
    return { label: `Terlambat ${Math.abs(bill.daysUntilDue)} hari`, className: 'text-expense' }
  }
  if (bill.daysUntilDue === 0) return { label: 'Hari ini', className: 'text-warning' }
  if (bill.daysUntilDue <= 7) return { label: `${bill.daysUntilDue} hari lagi`, className: 'text-warning' }
  return null
}

/** One bill as a list row. Render inside a <ul>. */
export function BillCard({ bill, onPay, onEdit, onDelete }: BillCardProps) {
  const dueStatus = getDueStatus(bill)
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
    <li className="flex flex-col gap-3 px-4 py-4 md:flex-row md:items-center md:gap-6 md:px-5">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <ProviderLogo provider={bill.provider} label={bill.name} size="md" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-sm font-semibold text-foreground">{bill.name}</h3>
            {bill.autopay && (
              <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-income">
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Autopay
              </span>
            )}
          </div>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{details}</p>
        </div>
        <p className="shrink-0 whitespace-nowrap text-sm font-semibold tabular-nums text-foreground">
          {formatRupiah(bill.amount)}
        </p>
      </div>

      <div className="flex shrink-0 items-center justify-between gap-3">
        <div className="min-w-0 text-xs tabular-nums md:w-32">
          {dueStatus && <p className={cn('truncate font-semibold', dueStatus.className)}>{dueStatus.label}</p>}
          {bill.status !== 'DONE' && (
            <p className="truncate text-muted-foreground">
              Jatuh tempo {formatDateShort(bill.due_date.slice(0, 10))}
            </p>
          )}
        </div>

        {/* Always visible: hover-only actions can't be discovered or reached by touch */}
        <div className="flex shrink-0 items-center justify-end gap-1 md:w-44">
          {bill.status !== 'DONE' && (
            <Button
              type="button"
              onClick={() => onPay(bill)}
              aria-label={`Bayar ${bill.name}`}
              className="h-11 rounded-lg px-4 shadow-none md:h-9"
            >
              Bayar
            </Button>
          )}
          <button
            type="button"
            onClick={() => onEdit(bill)}
            aria-label={`Edit ${bill.name}`}
            className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground md:h-9 md:w-9"
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(bill)}
            aria-label={`Hapus ${bill.name}`}
            className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-expense/10 hover:text-expense md:h-9 md:w-9"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </li>
  )
}
