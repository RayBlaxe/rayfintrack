'use client'

import { BudgetWithSpending } from '@/types'
import { formatRupiah } from '@/lib/formatters'
import { Meter } from '@/components/shared/Meter'
import { cn } from '@/lib/utils'

interface Props {
  budget: BudgetWithSpending
  emoji: string
  onClick: () => void
}

/** One category budget as a list row that opens its edit form. Render inside a <ul>. */
export function BudgetProgressItem({ budget, emoji, onClick }: Props) {
  const { category, spent, limit_amount: limit, remaining, pct } = budget
  const isOver = remaining < 0
  const isSpent = remaining === 0
  const isWarning = !isOver && (isSpent || pct >= 80)

  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="block w-full space-y-2 px-4 py-4 text-left transition-colors hover:bg-surface-2/60 focus-visible:-outline-offset-2 md:px-5"
      >
        <span className="flex items-baseline justify-between gap-3 text-sm">
          <span className="flex min-w-0 items-center gap-2 text-foreground">
            <span aria-hidden="true">{emoji}</span>
            <span className="truncate font-medium">{category}</span>
          </span>
          <span
            className={cn(
              'shrink-0 font-semibold tabular-nums',
              isOver ? 'text-expense' : isSpent ? 'text-warning' : 'text-foreground'
            )}
          >
            {isOver
              ? `Lewat ${formatRupiah(-remaining)}`
              : isSpent
              ? 'Anggaran habis'
              : `Sisa ${formatRupiah(remaining)}`}
          </span>
        </span>
        <Meter
          value={pct}
          label={`Anggaran ${category} terpakai`}
          className={isOver ? 'bg-expense' : isWarning ? 'bg-warning' : 'bg-primary'}
        />
        <span className="flex items-center justify-between gap-3 text-xs tabular-nums text-muted-foreground">
          <span className="min-w-0 truncate">
            {formatRupiah(spent)} dari {formatRupiah(limit)}
          </span>
          <span
            className={cn(
              'shrink-0',
              isOver ? 'font-medium text-expense' : isWarning && 'font-medium text-warning'
            )}
          >
            {pct.toFixed(0)}% terpakai
          </span>
        </span>
      </button>
    </li>
  )
}
