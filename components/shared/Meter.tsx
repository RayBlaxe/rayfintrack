import { ChevronsRight } from 'lucide-react'
import { cn } from '@/lib/utils'

interface Props {
  /** 0–100; the fill is clamped to this range. */
  value: number
  /** Accessible name, e.g. "Kebutuhan pokok". */
  label: string
  /** Fill color utility, e.g. `bg-primary`. */
  className?: string
  /** Track color utility, for meters on a non-card surface such as the hero. */
  trackClassName?: string
  /** Draws a tick at this percentage, e.g. an allocation target. */
  target?: number
  /** Caps the bar with an arrow when `value` exceeds 100, so it differs from exactly full. */
  showOverflow?: boolean
}

/** Thin progress bar shared by cards and heroes. */
export function Meter({
  value,
  label,
  className = 'bg-primary',
  trackClassName = 'bg-muted',
  target,
  showOverflow = false,
}: Props) {
  const pct = Math.min(Math.max(value, 0), 100)
  const overflows = showOverflow && value > 100
  return (
    <div className="relative w-full">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={Math.round(pct)}
        aria-valuetext={overflows ? `${Math.round(value)}%, melebihi 100%` : undefined}
        aria-valuemin={0}
        aria-valuemax={100}
        className={cn('h-1.5 w-full overflow-hidden rounded-full', trackClassName)}
      >
        <div
          className={cn('h-full rounded-full transition-[width] duration-500 ease-out', className)}
          style={{ width: `${pct}%` }}
        />
      </div>
      {target !== undefined && (
        <span
          aria-hidden="true"
          className="absolute -top-0.5 h-2.5 w-0.5 -translate-x-1/2 rounded-full bg-foreground/70"
          style={{ left: `${target}%` }}
        />
      )}
      {overflows && (
        <span
          aria-hidden="true"
          className="absolute -top-1 right-0 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-foreground text-card"
        >
          <ChevronsRight className="h-2.5 w-2.5" />
        </span>
      )}
    </div>
  )
}
