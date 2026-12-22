import { ArrowDown, ArrowUp } from 'lucide-react'
import type { Delta } from '@/lib/insights'
import { formatPercent, formatRupiahCompact } from '@/lib/formatters'
import { cn } from '@/lib/utils'

interface Props {
  delta: Delta
  /** Whether going up is good news (income) or bad news (spending). */
  upIsGood: boolean
  /** Formats the size of the change; receives a positive number. */
  format?: (amount: number) => string
  tone?: 'default' | 'hero'
  /** Puts the percentage on its own line, for narrow columns. */
  stacked?: boolean
}

/** "↑ Rp 1,2jt (12%)". The arrow carries the direction, the color whether that is good. */
export function DeltaText({ delta, upIsGood, format = formatRupiahCompact, tone = 'default', stacked = false }: Props) {
  const size = format(Math.abs(delta.amount))
  // Compare what is shown, so a rounded-away change doesn't get an arrow.
  if (size === format(0)) return <span>Tetap</span>

  const up = delta.amount > 0
  const good = up === upIsGood
  const Icon = up ? ArrowUp : ArrowDown
  const pct = delta.pct === null ? null : formatPercent(Math.abs(delta.pct))

  return (
    <span
      className={cn(
        'inline-flex items-baseline gap-1 font-medium tabular-nums',
        tone === 'hero'
          ? good
            ? 'text-hero-accent'
            : 'text-hero-expense'
          : good
          ? 'text-income'
          : 'text-expense'
      )}
    >
      <Icon className="h-3 w-3 shrink-0 self-center" aria-hidden="true" />
      <span className="sr-only">{up ? 'Naik' : 'Turun'}</span>
      <span>
        {size}
        {pct && <span className={cn(stacked && 'block sm:inline')}> ({pct})</span>}
      </span>
    </span>
  )
}
