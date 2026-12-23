'use client'

import { AlertTriangle } from 'lucide-react'
import { formatRupiah, formatRupiahCompact } from '@/lib/formatters'
import { StatRow, type StatItem } from '@/components/shared/StatRow'
import { cn } from '@/lib/utils'

interface Props {
  safeToSpendDaily: number
  todayExpense: number
  monthExpense: number
  monthIncome: number
  unpaidBillsThisMonth?: number
  /** Sum of this month's category budgets; 0 means no budget has been set. */
  totalBudget: number
  /** How far spending + unpaid bills exceed the budget; > 0 means overbudget. */
  overBudgetAmount: number
  /** The budget is used up exactly: nothing left, but not over. */
  budgetExhausted?: boolean
  liquidAssets: number
  daysRemaining: number
  /** True when the dashboard is viewing a past (already completed) month. */
  isPastMonth?: boolean
  /** e.g. "November 2026" — used as the hero label for past months. */
  periodLabel?: string
}

/** Says exactly how the headline number was derived (mirrors useDashboardMetrics). */
function getCalculationBasis({
  totalBudget,
  monthExpense,
  unpaidBills,
  liquidAssets,
  daysRemaining,
  overBudget,
  exhausted,
}: {
  totalBudget: number
  monthExpense: number
  unpaidBills: number
  liquidAssets: number
  daysRemaining: number
  overBudget: boolean
  exhausted: boolean
}): string {
  const bills = formatRupiahCompact(unpaidBills)
  // Overbudget sentences set two amounts against each other, which compact
  // rounding can print as equal. The non-breaking space keeps "Rp" on its number.
  const exact = (amount: number) => formatRupiah(amount).replace(' ', '\u00a0')

  if (totalBudget <= 0) {
    const basis = `Kas likuid ${formatRupiahCompact(liquidAssets)} ÷ ${daysRemaining} hari tersisa. Anggaran belum diatur`
    return unpaidBills > 0 ? `${basis}, belum dikurangi tagihan ${bills}.` : `${basis}.`
  }

  const remaining = totalBudget - monthExpense
  if (exhausted) {
    return unpaidBills > 0
      ? `Pengeluaran ${exact(monthExpense)} dan tagihan ${exact(unpaidBills)} yang belum dibayar pas menghabiskan anggaran ${exact(totalBudget)}.`
      : `Pengeluaran ${exact(monthExpense)} sudah pas dengan anggaran ${exact(totalBudget)}.`
  }
  if (overBudget) {
    if (remaining >= 0) {
      return `Sisa anggaran ${exact(remaining)} tidak cukup untuk tagihan ${exact(unpaidBills)} yang belum dibayar.`
    }
    const basis = `Pengeluaran ${exact(monthExpense)} melewati anggaran ${exact(totalBudget)}`
    return unpaidBills > 0 ? `${basis}, ditambah tagihan ${exact(unpaidBills)} yang belum dibayar.` : `${basis}.`
  }

  return unpaidBills > 0
    ? `(Sisa anggaran ${formatRupiahCompact(remaining)} − tagihan ${bills}) ÷ ${daysRemaining} hari tersisa`
    : `Sisa anggaran ${formatRupiahCompact(remaining)} ÷ ${daysRemaining} hari tersisa`
}

export function HeroCard({
  safeToSpendDaily,
  todayExpense,
  monthExpense,
  monthIncome,
  unpaidBillsThisMonth = 0,
  totalBudget,
  overBudgetAmount,
  budgetExhausted = false,
  liquidAssets,
  daysRemaining,
  isPastMonth = false,
  periodLabel,
}: Props) {
  const netMonth = monthIncome - monthExpense
  const overBudget = !isPastMonth && overBudgetAmount > 0
  const exhausted = !isPastMonth && budgetExhausted
  const negative = isPastMonth ? netMonth < 0 : overBudget

  const label = isPastMonth
    ? `${netMonth < 0 ? 'Defisit' : 'Surplus'} ${periodLabel ?? 'bulan tersebut'}`
    : overBudget
    ? 'Melebihi anggaran bulan ini'
    : exhausted
    ? 'Anggaran habis'
    : 'Aman dibelanjakan hari ini'

  const amount = isPastMonth ? Math.abs(netMonth) : overBudget ? overBudgetAmount : safeToSpendDaily

  const basis = isPastMonth
    ? 'Total pemasukan − total pengeluaran. Bulan sudah selesai.'
    : getCalculationBasis({
        totalBudget,
        monthExpense,
        unpaidBills: unpaidBillsThisMonth,
        liquidAssets,
        daysRemaining,
        overBudget,
        exhausted,
      })

  const stats: StatItem[] = [
    { label: 'Masuk', value: formatRupiahCompact(monthIncome), hint: 'Bulan ini' },
    { label: 'Keluar', value: formatRupiahCompact(monthExpense), hint: 'Bulan ini' },
  ]
  if (isPastMonth) {
    for (const stat of stats) stat.hint = periodLabel
  } else {
    stats.push({
      label: 'Hari ini',
      value: formatRupiahCompact(todayExpense),
      hint: todayExpense > 0 ? 'Terpakai' : 'Belum belanja',
    })
  }

  return (
    <section
      aria-label={label}
      className="flex h-full flex-col justify-between gap-6 rounded-xl bg-hero p-4 text-hero-foreground md:p-5"
    >
      <div>
        <p
          className={cn(
            'flex items-center gap-1.5 text-sm',
            overBudget
              ? 'font-semibold text-hero-expense'
              : exhausted
              ? 'font-semibold text-hero-warning'
              : 'text-hero-muted'
          )}
        >
          {(overBudget || exhausted) && <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />}
          {label}
        </p>
        <p
          className={cn(
            'mt-1 text-[32px] font-semibold leading-tight tracking-tight tabular-nums sm:text-[40px]',
            negative ? 'text-hero-expense' : exhausted ? 'text-hero-warning' : 'text-hero-accent'
          )}
        >
          {negative ? '−' : ''}
          {formatRupiah(amount)}
        </p>
        <p className="mt-2 text-pretty text-sm text-hero-muted">{basis}</p>
      </div>

      <StatRow tone="hero" items={stats} className="border-t border-hero-foreground/15 pt-4" />
    </section>
  )
}
