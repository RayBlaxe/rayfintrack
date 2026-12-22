import { Meter } from '@/components/shared/Meter'
import { formatRupiah } from '@/lib/formatters'
import { cn } from '@/lib/utils'

interface Props {
  liquidAssets: number
  /** Average of complete past months; null when there is no history yet. */
  avgMonthlyExpense: number | null
  monthsWithData: number
}

/** Months of runway that count as fully covered. */
const TARGET_MONTHS = 6

function getRunwayStatus(months: number) {
  if (months >= TARGET_MONTHS) return { label: 'Sangat aman', textClass: 'text-income', barClass: 'bg-income' }
  if (months >= 3) return { label: 'Cukup', textClass: 'text-warning', barClass: 'bg-warning' }
  return { label: 'Waspada', textClass: 'text-expense', barClass: 'bg-expense' }
}

/** How long liquid cash lasts. Independent of the selected period. */
export function RunwayCard({ liquidAssets, avgMonthlyExpense, monthsWithData }: Props) {
  const months = avgMonthlyExpense ? liquidAssets / avgMonthlyExpense : null
  const status = months === null ? null : getRunwayStatus(months)

  return (
    <section
      aria-labelledby="runway-title"
      className="flex h-full flex-col rounded-xl border border-border bg-card p-4 md:p-5"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="runway-title" className="text-base font-semibold text-foreground">
          Ketahanan dana darurat
        </h2>
        {status && <span className={cn('shrink-0 text-xs font-semibold', status.textClass)}>{status.label}</span>}
      </div>

      {months === null || avgMonthlyExpense === null || status === null ? (
        <>
          <p className="mt-4 text-xl font-semibold text-muted-foreground">Butuh data historis</p>
          <p className="mt-1 text-sm tabular-nums text-muted-foreground">
            Kas likuid {formatRupiah(liquidAssets)}. Butuh minimal 1 bulan penuh pengeluaran.
          </p>
        </>
      ) : (
        <>
          <p className="mt-4 text-2xl font-semibold tabular-nums text-foreground">
            {months.toFixed(1).replace('.', ',')} bulan
          </p>
          <div className="mt-3 space-y-2">
            <Meter
              value={(months / TARGET_MONTHS) * 100}
              label={`Ketahanan dana terhadap target ${TARGET_MONTHS} bulan`}
              className={status.barClass}
            />
            <p className="text-xs text-muted-foreground">Target {TARGET_MONTHS} bulan pengeluaran</p>
          </div>
          <p className="mt-auto pt-4 text-xs tabular-nums text-muted-foreground">
            Kas likuid {formatRupiah(liquidAssets)} ÷ rata-rata {formatRupiah(avgMonthlyExpense)} per bulan (
            {monthsWithData} bulan data)
          </p>
        </>
      )}
    </section>
  )
}
