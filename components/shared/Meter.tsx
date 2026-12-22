import { cn } from '@/lib/utils'

interface Props {
  /** 0–100; values outside the range are clamped. */
  value: number
  /** Accessible name, e.g. "Kebutuhan pokok". */
  label: string
  /** Fill color utility, e.g. `bg-primary`. */
  className?: string
  /** Track color utility, for meters on a non-card surface such as the hero. */
  trackClassName?: string
}

/** Thin progress bar shared by cards and heroes. */
export function Meter({ value, label, className = 'bg-primary', trackClassName = 'bg-muted' }: Props) {
  const pct = Math.min(Math.max(value, 0), 100)
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn('h-1.5 w-full overflow-hidden rounded-full', trackClassName)}
    >
      <div
        className={cn('h-full rounded-full transition-[width] duration-500 ease-out', className)}
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}
