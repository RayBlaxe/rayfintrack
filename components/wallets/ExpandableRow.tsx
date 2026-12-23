'use client'

import { useId, useState, type CSSProperties, type ReactNode } from 'react'
import { ChevronDown, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export interface RowAction {
  label: string
  icon: LucideIcon
  onClick: () => void
  destructive?: boolean
}

interface Props {
  /** Small decorative mark; the title already names the row. */
  mark?: ReactNode
  title: string
  meta: ReactNode
  badge?: ReactNode
  amount: string
  /** Text color utility for the title and amount, e.g. `text-muted-foreground`. */
  titleClassName?: string
  amountClassName?: string
  actions: RowAction[]
  /** Brand color for a left accent and a faint wash behind the row. */
  accentColor?: string
}

/** A flat list row that opens its actions underneath. Render inside a <ul>. */
export function ExpandableRow({
  mark,
  title,
  meta,
  badge,
  amount,
  titleClassName = 'text-foreground',
  amountClassName = 'text-foreground',
  actions,
  accentColor,
}: Props) {
  const [open, setOpen] = useState(false)
  const panelId = useId()

  return (
    <li>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls={panelId}
        style={accentColor ? ({ '--brand': accentColor } as CSSProperties) : undefined}
        className={cn(
          'flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2/60 focus-visible:-outline-offset-2 md:px-5',
          accentColor &&
            'relative bg-[linear-gradient(90deg,color-mix(in_srgb,var(--brand)_9%,transparent),transparent_55%)] before:absolute before:inset-y-3 before:left-0 before:w-[3px] before:rounded-r-full before:bg-[var(--brand)]'
        )}
      >
        {mark && (
          <span aria-hidden="true" className="flex shrink-0">
            {mark}
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className={cn('truncate text-sm font-medium', titleClassName)}>{title}</span>
            {badge}
          </span>
          <span className="mt-0.5 block truncate text-xs text-muted-foreground">{meta}</span>
        </span>
        <span className={cn('shrink-0 whitespace-nowrap text-right text-sm font-semibold tabular-nums', amountClassName)}>
          {amount}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')}
        />
      </button>
      <div
        id={panelId}
        role="group"
        aria-label={`Aksi untuk ${title}`}
        hidden={!open}
        className="flex flex-wrap gap-2 px-4 pb-4 pt-1 md:px-5"
      >
        {actions.map(({ label, icon: Icon, onClick, destructive }) => (
          <Button
            key={label}
            type="button"
            variant="outline"
            onClick={onClick}
            className={cn(
              'h-11 rounded-lg border-border px-3 font-medium shadow-none md:h-9',
              destructive && 'text-expense hover:bg-expense/10'
            )}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {label}
          </Button>
        ))}
      </div>
    </li>
  )
}
