'use client'

import { Account, Asset } from '@/types'
import { computeNetWorth } from '@/lib/financialEngine'
import { formatRupiah, formatRupiahCompact } from '@/lib/formatters'
import { StatRow } from '@/components/shared/StatRow'
import { cn } from '@/lib/utils'

interface Props {
  accounts: Account[]
  assets: Asset[]
  /** Average monthly expense from complete past months; null when there is no history yet. */
  avgMonthlyExpense: number | null
}

function getRunwayLevel(months: number): { label: string; className: string } {
  if (months >= 12) return { label: 'Sangat aman', className: 'text-hero-foreground' }
  if (months >= 6) return { label: 'Aman', className: 'text-hero-foreground' }
  if (months >= 3) return { label: 'Cukup', className: 'text-hero-warning' }
  return { label: 'Waspada', className: 'text-hero-expense' }
}

export function NetWorthHero({ accounts, assets, avgMonthlyExpense }: Props) {
  const { liquidAssets, ccDebt, assetValue, netWorth } = computeNetWorth(accounts, assets)
  // Never divide by a partial month or a placeholder "1" — without at least one
  // complete month of expense history we show an honest "need data" state.
  const hasRunwayData = avgMonthlyExpense !== null && avgMonthlyExpense > 0
  const runway = hasRunwayData ? liquidAssets / (avgMonthlyExpense as number) : null
  const level = runway === null ? null : getRunwayLevel(runway)

  return (
    <section
      aria-label="Total kekayaan bersih"
      className="rounded-xl bg-hero p-4 text-hero-foreground md:p-5"
    >
      <p className="text-sm text-hero-muted">Total kekayaan bersih</p>
      <p
        className={cn(
          'mt-1 text-[32px] font-semibold leading-tight tracking-tight tabular-nums sm:text-[40px]',
          netWorth < 0 ? 'text-hero-expense' : 'text-hero-accent'
        )}
      >
        {formatRupiah(netWorth)}
      </p>
      <p className="mt-2 text-sm text-hero-muted">
        {runway === null || level === null ? (
          'Ketahanan dana butuh minimal 1 bulan penuh data pengeluaran.'
        ) : (
          <>
            Kas likuid cukup untuk{' '}
            <span className={cn('font-semibold tabular-nums', level.className)}>
              {runway.toFixed(1)} bulan ({level.label.toLowerCase()})
            </span>
          </>
        )}
      </p>

      <StatRow
        tone="hero"
        className="mt-6 border-t border-hero-foreground/15 pt-4"
        items={[
          { label: 'Kas likuid', value: formatRupiahCompact(liquidAssets) },
          { label: 'Aset & investasi', value: formatRupiahCompact(assetValue) },
          {
            label: 'Utang kartu',
            value: formatRupiahCompact(ccDebt),
            valueClassName: ccDebt > 0 ? 'text-hero-expense' : undefined,
          },
        ]}
      />
    </section>
  )
}
