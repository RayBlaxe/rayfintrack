import { DeltaText } from '@/components/insights/DeltaText'
import {
  SMALL_EXPENSE_LIMIT,
  findRisingCategories,
  merchantLabel,
  type PeriodAnalysis,
} from '@/lib/insights'
import { formatDateRange, formatDayLabel, formatPercent, formatRupiah } from '@/lib/formatters'

const CARD_CLASS = 'h-full rounded-xl border border-border bg-card p-4 md:p-5'

/** Categories that grew the most. Render only when there is a previous period. */
export function RisingCategoriesCard({ analysis }: { analysis: PeriodAnalysis }) {
  const rising = findRisingCategories(analysis)
  const { previous: range } = analysis.period

  return (
    <section aria-labelledby="rising-title" className={CARD_CLASS}>
      <h3 id="rising-title" className="text-base font-semibold text-foreground">
        Kategori yang naik paling cepat
      </h3>
      <p className="mt-0.5 text-sm text-muted-foreground">Dibanding {formatDateRange(range.start, range.end)}</p>

      {rising.length === 0 ? (
        <p className="mt-5 text-sm text-foreground">Tidak ada kategori yang naik di periode ini.</p>
      ) : (
        <ol className="mt-3 divide-y divide-border">
          {rising.map(({ category, amount, delta }) => (
            <li key={category} className="flex items-baseline justify-between gap-3 py-3 text-sm last:pb-0">
              <span className="min-w-0">
                <span className="block truncate font-medium text-foreground">{category}</span>
                <span className="mt-0.5 block text-xs tabular-nums text-muted-foreground">
                  {delta.pct === null
                    ? 'Belum ada di periode sebelumnya'
                    : `${formatRupiah(amount - delta.amount)} jadi ${formatRupiah(amount)}`}
                </span>
              </span>
              <span className="shrink-0">
                <DeltaText delta={delta} upIsGood={false} />
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

/** Small figures about how the user spends and records. */
export function HabitStatsCard({ analysis }: { analysis: PeriodAnalysis }) {
  const { daily, expenses, totals, largest, small } = analysis
  const stats: { label: string; value: string; hint?: string }[] = [
    { label: 'Rata-rata per hari', value: formatRupiah(daily.average), hint: `Dari ${daily.days} hari` },
    {
      label: 'Rata-rata per transaksi',
      value: formatRupiah(expenses.length > 0 ? totals.expense / expenses.length : 0),
    },
    { label: 'Jumlah transaksi', value: String(expenses.length), hint: 'Pengeluaran saja' },
    {
      label: 'Transaksi terbesar',
      value: largest ? formatRupiah(largest.amount) : '–',
      hint: largest ? `${merchantLabel(largest)}, ${formatDayLabel(largest.transaction_date)}` : undefined,
    },
    {
      label: 'Hari tercatat',
      value: `${daily.recordedDays}/${daily.days} hari`,
      hint: 'Hari yang punya catatan',
    },
    {
      label: 'Potensi kebocoran kecil',
      value: formatRupiah(small.total),
      hint: `${formatPercent(small.share)} dari pengeluaran, ${small.count} transaksi di bawah ${formatRupiah(SMALL_EXPENSE_LIMIT)}`,
    },
  ]

  return (
    <section aria-labelledby="habit-title" className={CARD_CLASS}>
      <h3 id="habit-title" className="text-base font-semibold text-foreground">
        Kebiasaan dalam angka
      </h3>
      <dl className="mt-4 grid grid-cols-2 gap-x-5 gap-y-5 sm:grid-cols-3">
        {stats.map(({ label, value, hint }) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-base font-semibold tabular-nums text-foreground">{value}</dd>
            {hint && <dd className="mt-0.5 line-clamp-3 text-xs tabular-nums text-muted-foreground">{hint}</dd>}
          </div>
        ))}
      </dl>
    </section>
  )
}
