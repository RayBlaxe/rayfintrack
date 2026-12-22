import type { ReactNode } from 'react'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

interface Props {
  title: ReactNode
  description?: ReactNode
  /** Slot for a <MonthPicker />. Wraps under the title when space runs out. */
  month?: ReactNode
  actions?: ReactNode
  /** Shows a back link, for pages nested under another one. */
  backHref?: string
  backLabel?: string
}

/** The page title row. Gutters and top spacing belong to AppShell. */
export function PageHeader({ title, description, month, actions, backHref, backLabel = 'Kembali' }: Props) {
  return (
    <header className="flex flex-wrap items-center gap-x-3 gap-y-3">
      <div className="flex min-w-48 flex-1 items-center gap-3">
        {backHref && (
          <Link
            href={backHref}
            aria-label={backLabel}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Link>
        )}
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight text-foreground md:text-2xl">{title}</h1>
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
      {month}
    </header>
  )
}
