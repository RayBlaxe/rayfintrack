'use client'
import { AlertTriangle, TrendingUp, TrendingDown, ArrowRight } from 'lucide-react'
import { motion } from 'framer-motion'
import { formatRupiah, formatRupiahCompact } from '@/lib/formatters'

interface Props {
  safeToSpendDaily: number
  todayExpense: number
  todayIncome: number
  monthExpense: number
  monthIncome: number
  unpaidBillsThisMonth?: number
  /** Sum of this month's category budgets; 0 means no budget has been set. */
  totalBudget: number
  /** How far spending + unpaid bills exceed the budget; > 0 means overbudget. */
  overBudgetAmount: number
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
}: {
  totalBudget: number
  monthExpense: number
  unpaidBills: number
  liquidAssets: number
  daysRemaining: number
  overBudget: boolean
}): string {
  const bills = formatRupiahCompact(unpaidBills)

  if (totalBudget <= 0) {
    const basis = `Perkiraan dari kas likuid ${formatRupiahCompact(liquidAssets)} ÷ ${daysRemaining} hari, anggaran belum diatur`
    return unpaidBills > 0 ? `${basis} · belum dikurangi tagihan ${bills}` : basis
  }

  const remaining = totalBudget - monthExpense
  if (overBudget) {
    if (remaining >= 0) {
      return `Sisa anggaran ${formatRupiahCompact(remaining)} tidak cukup untuk tagihan ${bills} yang belum dibayar`
    }
    const basis = `Pengeluaran ${formatRupiahCompact(monthExpense)} melewati anggaran ${formatRupiahCompact(totalBudget)}`
    return unpaidBills > 0 ? `${basis} · ditambah tagihan ${bills} yang belum dibayar` : basis
  }

  return unpaidBills > 0
    ? `(Sisa anggaran ${formatRupiahCompact(remaining)} − tagihan ${bills}) ÷ ${daysRemaining} hari`
    : `Sisa anggaran ${formatRupiahCompact(remaining)} ÷ ${daysRemaining} hari`
}

export function HeroCard({
  safeToSpendDaily,
  todayExpense,
  todayIncome,
  monthExpense,
  monthIncome,
  unpaidBillsThisMonth = 0,
  totalBudget,
  overBudgetAmount,
  liquidAssets,
  daysRemaining,
  isPastMonth = false,
  periodLabel,
}: Props) {
  const hasSpentToday = todayExpense > 0
  const overBudget = overBudgetAmount > 0
  const calculationBasis = getCalculationBasis({
    totalBudget,
    monthExpense,
    unpaidBills: unpaidBillsThisMonth,
    liquidAssets,
    daysRemaining,
    overBudget,
  })
  const netMonth = monthIncome - monthExpense
  const isSurplus = netMonth >= 0

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.1 }}
      className="rounded-3xl p-6 hero-gradient overflow-hidden relative"
    >
      {/* Decorative circles */}
      <div className="absolute -top-10 -right-10 h-40 w-40 rounded-full bg-white/5" />
      <div className="absolute -bottom-6 -left-6 h-28 w-28 rounded-full bg-white/5" />

      {/* Header */}
      <p className="text-white/60 text-xs font-semibold uppercase tracking-widest mb-4">
        {isPastMonth ? `Ringkasan ${periodLabel ?? 'Bulan Tersebut'}` : 'Sekilas Hari Ini'}
      </p>

      {isPastMonth ? (
        /* Past month: final monthly summary, no "today" claims */
        <div className="mb-5">
          <p className="text-white/50 text-sm mb-1">
            {isSurplus ? 'Surplus bulan tersebut' : 'Defisit bulan tersebut'}
          </p>
          <motion.p
            className={`text-4xl font-bold tracking-tight ${
              isSurplus ? 'text-[#CCFF00]' : 'text-[#FF85A1]'
            }`}
            key={netMonth}
            initial={{ scale: 0.95 }}
            animate={{ scale: 1 }}
          >
            {isSurplus ? '' : '−'}
            {formatRupiah(Math.abs(netMonth))}
          </motion.p>
          <p className="text-white/50 text-xs mt-1">Total pemasukan − total pengeluaran</p>
        </div>
      ) : (
        /* Safe to spend, or by how much the month is overbudget */
        <div className="mb-5">
          <p
            className={`text-sm mb-1 ${
              overBudget ? 'text-[#FF85A1] font-semibold flex items-center gap-1.5' : 'text-white/50'
            }`}
          >
            {overBudget ? (
              <>
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                Overbudget bulan ini
              </>
            ) : (
              'Aman dibelanjakan hari ini'
            )}
          </p>
          <motion.p
            className={`text-4xl font-bold tracking-tight tabular-nums ${
              overBudget ? 'text-[#FF85A1]' : 'text-hero-accent'
            }`}
            key={overBudget ? -overBudgetAmount : safeToSpendDaily}
            initial={{ scale: 0.95 }}
            animate={{ scale: 1 }}
          >
            {overBudget ? `−${formatRupiah(overBudgetAmount)}` : formatRupiah(safeToSpendDaily)}
          </motion.p>
          <p className="text-white/60 text-xs mt-1">{calculationBasis}</p>
        </div>
      )}

      {/* Income vs Expense */}
      <div className="flex gap-4 mb-5">
        <div className="flex items-center gap-2.5 flex-1">
          <div className="h-8 w-8 rounded-full bg-[#CCFF00]/15 flex items-center justify-center">
            <TrendingUp className="h-3.5 w-3.5 text-[#CCFF00]" />
          </div>
          <div>
            <p className="text-white/40 text-[10px] uppercase tracking-wide">Pemasukan</p>
            <p className="text-[#CCFF00] text-sm font-bold">{formatRupiahCompact(monthIncome)}</p>
          </div>
        </div>
        <div className="w-px bg-white/10" />
        <div className="flex items-center gap-2.5 flex-1">
          <div className="h-8 w-8 rounded-full bg-[#FF85A1]/15 flex items-center justify-center">
            <TrendingDown className="h-3.5 w-3.5 text-[#FF85A1]" />
          </div>
          <div>
            <p className="text-white/40 text-[10px] uppercase tracking-wide">Pengeluaran</p>
            <p className="text-[#FF85A1] text-sm font-bold">{formatRupiahCompact(monthExpense)}</p>
          </div>
        </div>
      </div>

      {/* Status line */}
      <div className="border-t border-white/10 pt-3 flex items-center justify-between">
        <p className="text-white/50 text-xs">
          {isPastMonth
            ? 'Bulan sudah selesai · angka final bulan tersebut'
            : !hasSpentToday
            ? '🎉 Belum ada pengeluaran hari ini'
            : `💸 Sudah belanja ${formatRupiahCompact(todayExpense)} hari ini`}
        </p>
        <ArrowRight className="h-3.5 w-3.5 text-white/30" />
      </div>
    </motion.div>
  )
}
