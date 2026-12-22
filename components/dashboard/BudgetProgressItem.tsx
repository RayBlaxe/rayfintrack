'use client'

import { BudgetWithSpending } from '@/types'
import { CATEGORY_EMOJI } from '@/lib/constants'
import { formatRupiahCompact } from '@/lib/formatters'
import { Meter } from '@/components/shared/Meter'
import { cn } from '@/lib/utils'

interface Props {
  budget: BudgetWithSpending
  onClick?: () => void
}

/** One category budget as a list row. The card and dividers belong to the list. */
export function BudgetProgressItem({ budget, onClick }: Props) {
  const { category, spent, limit_amount: limit, remaining, pct } = budget
  const isOver = pct >= 100
  const isWarning = pct >= 80 && pct < 100

  const content = (
    <>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="flex min-w-0 items-center gap-2 text-foreground">
          <span aria-hidden="true">{CATEGORY_EMOJI[category] ?? '📁'}</span>
          <span className="truncate font-medium">{category}</span>
        </span>
        <span className="shrink-0 tabular-nums">
          <span className={cn('font-semibold', isOver ? 'text-expense' : 'text-foreground')}>
            {formatRupiahCompact(spent)}
          </span>
          <span className="text-muted-foreground"> / {formatRupiahCompact(limit)}</span>
        </span>
      </div>
      <Meter
        value={pct}
        label={`Anggaran ${category} terpakai`}
        className={isOver ? 'bg-expense' : isWarning ? 'bg-warning' : 'bg-primary'}
      />
      <div className="flex items-center justify-between gap-3 text-xs tabular-nums">
        <span className={isWarning ? 'text-warning' : 'text-muted-foreground'}>{pct.toFixed(0)}% terpakai</span>
        <span className={remaining >= 0 ? 'text-muted-foreground' : 'font-semibold text-expense'}>
          {remaining >= 0
            ? `Sisa ${formatRupiahCompact(remaining)}`
            : `Lewat ${formatRupiahCompact(-remaining)}`}
        </span>
      </div>
    </>
  )

  if (!onClick) return <div className="space-y-2 px-4 py-4 md:px-5">{content}</div>

  return (
    <button
      type="button"
      onClick={onClick}
      className="block w-full space-y-2 px-4 py-4 text-left transition-colors hover:bg-surface-2 focus-visible:-outline-offset-2 md:px-5"
    >
      {content}
    </button>
  )
}
