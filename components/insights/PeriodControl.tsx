'use client'

import { PERIOD_OPTIONS, type PeriodKey } from '@/lib/insights'

interface Props {
  value: PeriodKey
  onChange: (period: PeriodKey) => void
}

/** Segmented control on native radios, so arrow keys and screen readers work as expected. */
export function PeriodControl({ value, onChange }: Props) {
  return (
    <fieldset className="w-full min-w-0 sm:w-auto">
      <legend className="sr-only">Periode</legend>
      <div className="grid grid-cols-4 gap-1 rounded-lg border border-border bg-card p-1">
        {PERIOD_OPTIONS.map(({ key, label }) => (
          <label
            key={key}
            className="relative flex h-10 cursor-pointer items-center justify-center whitespace-nowrap rounded-md px-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring sm:px-3 md:h-8"
          >
            <input
              type="radio"
              name="insight-period"
              value={key}
              checked={value === key}
              onChange={() => onChange(key)}
              className="sr-only"
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
