import type { Transaction } from '@/types'
import { formatDayLabel, formatRupiah } from '@/lib/formatters'

interface Props {
  title: string
  transactions: Transaction[]
  labelOf: (t: Transaction) => string
}

/** A few expenses as label, date and amount. */
export function TransactionMiniList({ title, transactions, labelOf }: Props) {
  return (
    <div>
      <h4 className="text-xs font-medium text-muted-foreground">{title}</h4>
      <ul className="mt-1 divide-y divide-border">
        {transactions.map((t) => (
          <li key={t.id} className="flex items-baseline justify-between gap-3 py-2.5 text-sm">
            <span className="min-w-0">
              <span className="block truncate font-medium text-foreground">{labelOf(t)}</span>
              <span className="mt-0.5 block text-xs tabular-nums text-muted-foreground">
                {formatDayLabel(t.transaction_date)}
              </span>
            </span>
            <span className="shrink-0 font-semibold tabular-nums text-foreground">{formatRupiah(t.amount)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
