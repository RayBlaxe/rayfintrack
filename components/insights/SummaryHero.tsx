import type { ReactNode } from 'react'
import { StatRow } from '@/components/shared/StatRow'
import { Skeleton } from '@/components/ui/skeleton'
import { DeltaText } from '@/components/insights/DeltaText'
import { computeDelta, type PeriodAnalysis } from '@/lib/insights'
import { formatDateRange, formatDayLabel, formatPercent, formatRupiah, formatRupiahCompact } from '@/lib/formatters'

interface Props {
  analysis: PeriodAnalysis
  comparisonPending?: boolean
}

const formatPoints = (points: number) => `${Math.round(points)} poin`

/** Spending as the headline figure, with income, net and savings rate as columns. */
export function SummaryHero({ analysis, comparisonPending = false }: Props) {
  const { period, totals, previous } = analysis
  const before = previous?.totals ?? null

  const renderDelta = (delta: ReactNode) =>
    comparisonPending ? <Skeleton className="mt-1 h-3 w-16 bg-hero-foreground/15" /> : before ? delta : null

  return (
    <section
      aria-label="Ringkasan periode"
      className="flex h-full flex-col justify-between gap-6 rounded-xl bg-hero p-4 text-hero-foreground md:p-5"
    >
      <div>
        <p className="text-sm text-hero-muted">
          Pengeluaran {formatDateRange(period.range.start, period.asOf)}
        </p>
        <p className="mt-1 text-[32px] font-semibold leading-tight tracking-tight tabular-nums text-hero-accent sm:text-[40px]">
          {formatRupiah(totals.expense)}
        </p>
        <div className="mt-2 min-h-5 text-sm text-hero-muted">
          {comparisonPending ? (
            <Skeleton className="h-4 w-56 max-w-full bg-hero-foreground/15" />
          ) : before ? (
            <p>
              <DeltaText
                delta={computeDelta(totals.expense, before.expense)}
                upIsGood={false}
                format={formatRupiah}
                tone="hero"
              />{' '}
              <span className="whitespace-nowrap">
                vs {formatDateRange(period.previous.start, period.previous.end)}
              </span>
            </p>
          ) : (
            <p>
              Belum ada catatan di periode sebelumnya untuk dibandingkan.
            </p>
          )}
        </div>
        {previous?.recordsStart && (
          <p className="mt-1 text-xs text-hero-muted">
            Catatan pembanding baru dimulai {formatDayLabel(previous.recordsStart)}, jadi perubahannya belum setara.
          </p>
        )}
      </div>

      <StatRow
        tone="hero"
        className="border-t border-hero-foreground/15 pt-4"
        items={[
          {
            label: 'Pemasukan',
            value: formatRupiahCompact(totals.income),
            hint: renderDelta(
              before && (
                <DeltaText delta={computeDelta(totals.income, before.income)} upIsGood tone="hero" stacked />
              )
            ),
          },
          {
            label: 'Selisih',
            value: formatRupiahCompact(totals.net),
            valueClassName: totals.net < 0 ? 'text-hero-expense' : undefined,
            hint: renderDelta(
              before && <DeltaText delta={computeDelta(totals.net, before.net)} upIsGood tone="hero" stacked />
            ),
          },
          {
            label: 'Tingkat tabungan',
            value: totals.savingsRate === null ? '–' : formatPercent(totals.savingsRate),
            valueClassName: totals.savingsRate !== null && totals.savingsRate < 0 ? 'text-hero-expense' : undefined,
            hint:
              totals.savingsRate === null
                ? 'Tanpa pemasukan'
                : renderDelta(
                    before && before.savingsRate !== null ? (
                      <DeltaText
                        // Already a percentage, so the change is in points and has no percentage of its own.
                        delta={{ amount: totals.savingsRate - before.savingsRate, pct: null }}
                        upIsGood
                        format={formatPoints}
                        tone="hero"
                      />
                    ) : null
                  ),
          },
        ]}
      />
    </section>
  )
}
