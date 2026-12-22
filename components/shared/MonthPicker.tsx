'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { formatMonthYear, resolveMonthDate } from '@/lib/formatters'
import { cn } from '@/lib/utils'

interface Props {
  date: Date
  onChange: (date: Date) => void
  className?: string
}

const STEP_CLASS =
  'flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground focus-visible:-outline-offset-2 disabled:pointer-events-none disabled:opacity-30 md:h-9 md:w-9'

export function MonthPicker({ date, onChange, className }: Props) {
  // resolveMonthDate works from the month alone, so a 29–31 day month never
  // skips one, and coming back to the current month restores today's date.
  const shiftMonth = (delta: number) => {
    onChange(resolveMonthDate(date.getFullYear(), date.getMonth() + delta))
  }
  const prev = () => shiftMonth(-1)
  const next = () => shiftMonth(1)
  const isCurrentMonth =
    date.getMonth() === new Date().getMonth() &&
    date.getFullYear() === new Date().getFullYear()

  return (
    <div className={cn('flex items-center rounded-lg border border-border bg-card', className)}>
      <button type="button" aria-label="Bulan sebelumnya" onClick={prev} className={STEP_CLASS}>
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      </button>
      <span
        aria-live="polite"
        className="min-w-32 select-none px-1 text-center text-sm font-medium tabular-nums text-foreground"
      >
        {formatMonthYear(date)}
      </span>
      <button
        type="button"
        aria-label="Bulan berikutnya"
        onClick={next}
        disabled={isCurrentMonth}
        className={STEP_CLASS}
      >
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  )
}
