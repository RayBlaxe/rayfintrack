import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface StatItem {
  label: string
  value: ReactNode
  hint?: ReactNode
  /** Text color utility for the value, e.g. `text-expense`. */
  valueClassName?: string
}

interface Props {
  items: StatItem[]
  /** `hero` when the row sits on the dark hero surface. */
  tone?: 'default' | 'hero'
  className?: string
}

/** Supporting figures as divided columns, instead of a tile per number. */
export function StatRow({ items, tone = 'default', className }: Props) {
  const onHero = tone === 'hero'
  return (
    <dl
      className={cn('grid divide-x', onHero ? 'divide-hero-foreground/15' : 'divide-border', className)}
      style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
    >
      {items.map((item) => (
        <div key={item.label} className="min-w-0 px-3 first:pl-0 last:pr-0 sm:px-4">
          <dt className={cn('text-xs', onHero ? 'text-hero-muted' : 'text-muted-foreground')}>{item.label}</dt>
          <dd
            className={cn(
              'mt-1 truncate text-sm font-semibold tabular-nums sm:text-base',
              onHero ? 'text-hero-foreground' : 'text-foreground',
              item.valueClassName
            )}
          >
            {item.value}
          </dd>
          {item.hint && (
            <dd className={cn('mt-0.5 truncate text-xs', onHero ? 'text-hero-muted' : 'text-muted-foreground')}>
              {item.hint}
            </dd>
          )}
        </div>
      ))}
    </dl>
  )
}
