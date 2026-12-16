'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { Account, Asset } from '@/types'
import { isDebtAccountName } from '@/lib/bankThemes'
import { formatRupiah, formatRupiahCompact } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { Clock } from 'lucide-react'

interface Props {
  accounts: Account[]
  assets: Asset[]
  /** Average monthly expense from complete past months; null when there is no history yet. */
  avgMonthlyExpense: number | null
}

const NOISE_TEXTURE_DATA_URI =
  "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 180 180' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.75'/%3E%3C/svg%3E\")"

function getRunwayLevel(months: number): { label: string; color: string } {
  if (months >= 12) return { label: 'EXCELLENT', color: '#6EE7B7' }
  if (months >= 6)  return { label: 'AMAN',       color: '#34D399' }
  if (months >= 3)  return { label: 'CUKUP',      color: '#FCD34D' }
  return                    { label: 'WASPADA',    color: '#FCA5A5' }
}

export function NetWorthHero({ accounts, assets, avgMonthlyExpense }: Props) {
  const prefersReducedMotion = useReducedMotion()

  const liquidAssets = accounts
    .filter(a => !isDebtAccountName(a.account_name))
    .reduce((s, a) => s + a.current_balance, 0)

  const ccDebt = accounts
    .filter(a => isDebtAccountName(a.account_name))
    .reduce((s, a) => s + Math.abs(Math.min(a.current_balance, 0)), 0)

  const assetValue = assets.reduce((s, a) => s + a.value, 0)
  const netWorth = liquidAssets + assetValue - ccDebt
  // Never divide by a partial month or a placeholder "1" — without at least one
  // complete month of expense history we show an honest "need data" state.
  const hasRunwayData = avgMonthlyExpense !== null && avgMonthlyExpense > 0
  const runway = hasRunwayData ? liquidAssets / (avgMonthlyExpense as number) : null
  const { label, color } =
    runway === null
      ? { label: 'BUTUH DATA HISTORIS', color: '#CBD5E1' }
      : getRunwayLevel(runway)

  return (
    <div className="mx-5 rounded-3xl p-5 sm:p-6 hero-gradient relative overflow-hidden border border-white/15 shadow-[0_18px_40px_-14px_rgba(11,59,72,0.55),inset_0_1px_0_rgba(255,255,255,0.22)] transition-all">
      {/* Radial studio highlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(75% 65% at 88% 4%, rgba(52, 211, 153, 0.22) 0%, rgba(16, 185, 129, 0.06) 45%, transparent 72%)',
        }}
      />

      {/* Edge vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(120% 95% at 50% 0%, transparent 52%, rgba(4, 15, 22, 0.42) 100%)',
        }}
      />

      {/* Subtle tactile grain */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.04] mix-blend-overlay"
        style={{ backgroundImage: NOISE_TEXTURE_DATA_URI }}
      />

      <div className="relative z-10">
        <p className="text-emerald-200/85 text-[11px] uppercase tracking-[0.14em] font-semibold mb-1.5">
          Total Kekayaan Bersih
        </p>

        <motion.p
          className="text-white text-3xl sm:text-[38px] font-extrabold font-mono tabular-nums tracking-[-0.035em] leading-[1.08] mb-3.5"
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        >
          {formatRupiah(netWorth)}
        </motion.p>

        {/* Runway capsule */}
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <div
            className="inline-flex flex-wrap items-center gap-2 rounded-full bg-black/25 px-3 py-1.5 border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
            title={
              runway === null
                ? 'Butuh minimal 1 bulan penuh data pengeluaran untuk menghitung ketahanan dana'
                : `Kas likuid dibagi rata-rata pengeluaran bulanan`
            }
          >
            <Clock className="h-3.5 w-3.5 text-white/60 shrink-0" aria-hidden="true" />
            <span className="text-white/80 text-xs font-medium">
              Ketahanan Dana:{' '}
              <span className="font-bold font-mono tabular-nums text-white">
                {runway === null ? 'Butuh data historis' : `${runway.toFixed(1)} Bulan`}
              </span>
            </span>
            <span
              className="inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-wide px-2 py-0.5 rounded-full border"
              style={{
                color,
                backgroundColor: `${color}1A`,
                borderColor: `${color}45`,
              }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full shrink-0"
                style={{ backgroundColor: color }}
                aria-hidden="true"
              />
              {label}
            </span>
          </div>
        </div>

        {/* 3 metric tiles */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <div className="min-w-0 rounded-2xl bg-black/25 backdrop-blur-xs p-3 sm:p-3.5 border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
            <p className="text-white/65 text-[10px] uppercase font-semibold tracking-[0.08em] mb-1.5 truncate">
              Kas Likuid
            </p>
            <p className="text-emerald-300 text-[13px] sm:text-[15px] font-bold font-mono tabular-nums tracking-tight truncate">
              {formatRupiahCompact(liquidAssets)}
            </p>
          </div>

          <div className="min-w-0 rounded-2xl bg-black/25 backdrop-blur-xs p-3 sm:p-3.5 border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
            <p className="text-white/65 text-[10px] uppercase font-semibold tracking-[0.08em] mb-1.5 truncate">
              Aset Tetap/Inv
            </p>
            <p className="text-white text-[13px] sm:text-[15px] font-bold font-mono tabular-nums tracking-tight truncate">
              {formatRupiahCompact(assetValue)}
            </p>
          </div>

          <div className="min-w-0 rounded-2xl bg-black/25 backdrop-blur-xs p-3 sm:p-3.5 border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
            <p className="text-white/65 text-[10px] uppercase font-semibold tracking-[0.08em] mb-1.5 truncate">
              Utang CC
            </p>
            <p
              className={cn(
                'text-[13px] sm:text-[15px] font-bold font-mono tabular-nums tracking-tight truncate',
                ccDebt > 0 ? 'text-rose-300' : 'text-white/80'
              )}
            >
              {formatRupiahCompact(ccDebt)}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
