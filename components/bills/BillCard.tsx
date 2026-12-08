'use client'

import React from 'react'
import Link from 'next/link'
import { CheckCheck, Loader2, Pencil, Trash2 } from 'lucide-react'
import { BillWithMeta } from '@/types'
import { ACCOUNT_LABELS, BILL_CYCLE_LABELS, BILL_TYPE_META } from '@/lib/constants'
import { formatDateShort, formatRupiah } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { ProviderLogo } from './ProviderLogo'

interface BillCardProps {
  bill: BillWithMeta
  compact?: boolean
  href?: string
  onClick?: (bill: BillWithMeta) => void
  onPay?: (bill: BillWithMeta) => void
  onEdit?: (bill: BillWithMeta) => void
  onDelete?: (bill: BillWithMeta) => void
  deleting?: boolean
}

export function getDueBadgeMeta(bill: BillWithMeta): { label: string; className: string } {
  if (bill.status === 'PAUSED') {
    return {
      label: 'Dijeda',
      className:
        'bg-slate-100 text-slate-600 ring-slate-900/10 dark:bg-slate-800 dark:text-slate-300 dark:ring-white/10 font-medium',
    }
  }

  if (bill.status === 'DONE') {
    return {
      label: 'Selesai',
      className:
        'bg-emerald-500/10 text-emerald-700 ring-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/25 font-semibold',
    }
  }

  if (bill.daysUntilDue < 0) {
    return {
      label: `Terlambat ${Math.abs(bill.daysUntilDue)} hari`,
      className:
        'bg-rose-500/15 text-rose-700 ring-rose-500/30 dark:bg-rose-500/20 dark:text-rose-300 dark:ring-rose-400/30 font-semibold',
    }
  }

  if (bill.daysUntilDue === 0) {
    return {
      label: 'Hari ini',
      className:
        'bg-amber-500/20 text-amber-800 ring-amber-500/45 dark:bg-amber-500/25 dark:text-amber-200 dark:ring-amber-400/40 font-bold',
    }
  }

  if (bill.daysUntilDue <= 7) {
    return {
      label: `${bill.daysUntilDue} hari lagi`,
      className:
        'bg-amber-500/10 text-amber-700 ring-amber-500/25 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/25 font-semibold',
    }
  }

  return {
    label: formatDateShort(bill.due_date.slice(0, 10)),
    className:
      'bg-slate-100 text-slate-600 ring-slate-900/[0.07] dark:bg-slate-800/90 dark:text-slate-300 dark:ring-white/[0.08] font-medium',
  }
}

export function BillCard({
  bill,
  compact = false,
  href,
  onClick,
  onPay,
  onEdit,
  onDelete,
  deleting = false,
}: BillCardProps) {
  const dueBadge = getDueBadgeMeta(bill)
  const typeMeta = BILL_TYPE_META[bill.bill_type]
  const isCreditCard = bill.bill_type === 'CREDIT_CARD'
  const isOverdue = bill.status === 'ACTIVE' && bill.isOverdue
  const accountLabel = bill.source_account
    ? ACCOUNT_LABELS[bill.source_account] ?? bill.source_account
    : null

  if (compact) {
    const compactBody = (
      <div className="flex items-center justify-between gap-3 w-full">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <ProviderLogo provider={bill.provider} label={bill.name} size="sm" />
          <div className="min-w-0 flex-1 text-left">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
              {bill.name}
            </p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {bill.provider}
            </p>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1 shrink-0 text-right">
          <p
            className={cn(
              'font-mono tabular-nums text-sm font-bold leading-tight',
              isCreditCard
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-slate-950 dark:text-slate-50'
            )}
          >
            {formatRupiah(bill.amount)}
          </p>
          <span
            className={cn(
              'inline-flex items-center rounded-full px-2 py-0.5 text-[10px] ring-1 ring-inset whitespace-nowrap',
              dueBadge.className
            )}
          >
            {dueBadge.label}
          </span>
        </div>
      </div>
    )

    const compactClass = cn(
      'block w-full rounded-2xl border border-slate-200/80 dark:border-slate-800/80',
      'bg-slate-50/70 dark:bg-slate-900/50 p-3 transition-all',
      'hover:bg-white dark:hover:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700',
      'active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-emerald-500 focus-visible:outline-offset-2'
    )

    if (href) {
      return (
        <Link href={href} className={compactClass}>
          {compactBody}
        </Link>
      )
    }

    if (onClick) {
      return (
        <button
          type="button"
          onClick={() => onClick(bill)}
          className={cn(compactClass, 'cursor-pointer')}
        >
          {compactBody}
        </button>
      )
    }

    return <div className={compactClass}>{compactBody}</div>
  }

  return (
    <div
      className={cn(
        'group relative rounded-2xl border p-3.5 sm:p-4 transition-all',
        isOverdue
          ? 'border-rose-200/90 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/15 hover:border-rose-300 dark:hover:border-rose-800/80'
          : 'border-slate-200/80 dark:border-slate-800/80 bg-slate-50/60 dark:bg-slate-900/45 hover:bg-white dark:hover:bg-slate-900/80 hover:border-slate-300 dark:hover:border-slate-700',
        bill.status === 'PAUSED' && 'opacity-80'
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Left: Logo + Bill Details */}
        <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
          <ProviderLogo provider={bill.provider} label={bill.name} size="md" />

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                {bill.name}
              </p>
              {bill.autopay && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 ring-1 ring-inset ring-emerald-500/25 px-2 py-0.5 text-[10px] font-semibold shrink-0">
                  <CheckCheck className="h-3 w-3" aria-hidden="true" />
                  <span>Autopay</span>
                </span>
              )}
            </div>

            <div className="mt-1 flex items-center gap-2 flex-wrap">
              <span className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[160px]">
                {bill.provider}
              </span>
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold shrink-0',
                  typeMeta.tint
                )}
              >
                <span aria-hidden="true">{typeMeta.icon}</span>
                <span>{typeMeta.label}</span>
              </span>
            </div>

            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-400 dark:text-slate-500 truncate">
              <span>{BILL_CYCLE_LABELS[bill.cycle]}</span>
              {accountLabel && (
                <>
                  <span aria-hidden="true">•</span>
                  <span className="truncate">{accountLabel}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right: Amount + Due Badge + Actions */}
        <div className="flex items-center justify-between sm:justify-end gap-3 pt-2.5 sm:pt-0 border-t sm:border-t-0 border-slate-200/70 dark:border-slate-800/70 shrink-0">
          {/* Action buttons on mobile left / desktop hover-reveal right */}
          <div
            className={cn(
              'flex items-center gap-1.5 sm:order-2 transition-opacity duration-150',
              'opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:opacity-100'
            )}
          >
            {onPay && bill.status !== 'DONE' && (
              <button
                type="button"
                onClick={() => onPay(bill)}
                disabled={deleting}
                className="h-8 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 text-xs font-bold shadow-xs transition-all active:scale-95 disabled:opacity-50"
              >
                Bayar
              </button>
            )}
            {onEdit && (
              <button
                type="button"
                onClick={() => onEdit(bill)}
                disabled={deleting}
                aria-label={`Edit ${bill.name}`}
                className="h-8 w-8 rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                onClick={() => onDelete(bill)}
                disabled={deleting}
                aria-label={`Hapus ${bill.name}`}
                className="h-8 w-8 rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 transition-colors disabled:opacity-50"
              >
                {deleting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            )}
          </div>

          {/* Amount + Due Badge */}
          <div className="text-right sm:order-1">
            <p
              className={cn(
                'text-[10px] font-semibold uppercase tracking-wider leading-none mb-0.5',
                isCreditCard
                  ? 'text-rose-600/85 dark:text-rose-400/85'
                  : 'text-slate-400 dark:text-slate-500'
              )}
            >
              {isCreditCard ? 'Tagihan' : 'Nominal'}
            </p>
            <p
              className={cn(
                'font-mono tabular-nums font-bold text-sm sm:text-base leading-tight whitespace-nowrap',
                isCreditCard
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-950 dark:text-slate-50'
              )}
            >
              {formatRupiah(bill.amount)}
            </p>
            <div className="mt-1 flex justify-end">
              <span
                className={cn(
                  'inline-flex items-center rounded-full px-2 py-0.5 text-[10px] ring-1 ring-inset whitespace-nowrap',
                  dueBadge.className
                )}
              >
                {dueBadge.label}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
