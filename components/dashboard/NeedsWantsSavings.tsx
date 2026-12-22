'use client'

import { useState } from 'react'
import { formatRupiah, formatRupiahCompact } from '@/lib/formatters'
import type { Budget503020Result } from '@/lib/financialEngine'
import { Meter } from '@/components/shared/Meter'
import { NeedsWantsSavingsModal } from '@/components/dashboard/NeedsWantsSavingsModal'
import { cn } from '@/lib/utils'

interface Props {
  /** Output of compute503020 — this component never derives ratios itself. */
  allocation: Budget503020Result
  daysInMonth: number
  currentDay: number
  totalBudgetLimit: number
  /** True when viewing an already-completed month (no pacing / "Hari ke-X"). */
  isPastMonth?: boolean
  onRefresh?: () => void
}

const SOURCE_LABEL: Record<Budget503020Result['baselineSource'], string> = {
  USER_TARGET: 'target custom',
  BUDGET_SUM: 'total limit anggaran',
  REALIZED_INCOME: 'pemasukan bulan ini',
  DEFAULT: 'bawaan, belum diatur',
}

interface BucketRowProps {
  label: string
  amount: number
  pct: number
  target: number
  barClassName: string
  note: string
  isOver?: boolean
}

function BucketRow({ label, amount, pct, target, barClassName, note, isOver = false }: BucketRowProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm font-medium text-foreground">{label}</p>
        <p className="shrink-0 text-sm tabular-nums">
          <span className={cn('font-semibold', isOver ? 'text-expense' : 'text-foreground')}>
            {formatRupiahCompact(amount)}
          </span>{' '}
          <span className="text-muted-foreground">{pct.toFixed(0)}%</span>
        </p>
      </div>
      <Meter value={pct} label={label} className={isOver ? 'bg-expense' : barClassName} />
      <div className="flex justify-between gap-3 text-xs text-muted-foreground">
        <span>Target {target}%</span>
        <span className={cn('text-right', isOver && 'font-medium text-expense')}>{note}</span>
      </div>
    </div>
  )
}

/** The 50/30/20 card, shared by Dashboard and Insights. */
export function NeedsWantsSavings({
  allocation,
  daysInMonth,
  currentDay,
  totalBudgetLimit,
  isPastMonth = false,
  onRefresh,
}: Props) {
  const [showModal, setShowModal] = useState(false)

  const {
    effectiveBaseline,
    baselineSource,
    needsPctOfBaseline: needsPct,
    wantsPctOfBaseline: wantsPct,
    savingsPctOfBaseline: savingsPct,
    needsPacingStatus,
  } = allocation

  const needsIsOver = needsPct > 50
  const needsNote = needsIsOver
    ? `${(needsPct - 50).toFixed(0)}% di atas batas alokasi`
    : needsPacingStatus !== 'ON_TRACK'
    ? 'Mendekati batas alokasi'
    : 'Aman'

  const wantsIsOver = wantsPct > 30
  const wantsNote = wantsIsOver ? `${(wantsPct - 30).toFixed(0)}% di atas target` : 'Terkendali'

  const savingsNote =
    savingsPct > 100
      ? 'Termasuk surplus pemasukan di atas acuan'
      : savingsPct >= 20
      ? 'Optimal'
      : 'Di bawah target'

  return (
    <section
      aria-labelledby="allocation-title"
      className="h-full rounded-xl border border-border bg-card p-4 md:p-5"
    >
      <div className="mb-5 flex items-baseline justify-between gap-3">
        <h2 id="allocation-title" className="text-base font-semibold text-foreground">
          Alokasi 50/30/20
        </h2>
        <p className="shrink-0 text-xs tabular-nums text-muted-foreground">
          {isPastMonth ? 'Bulan penuh' : `Hari ${currentDay} dari ${daysInMonth}`}
        </p>
      </div>

      <div className="space-y-5">
        <BucketRow
          label="Kebutuhan pokok"
          amount={allocation.needsAmount}
          pct={needsPct}
          target={50}
          barClassName="bg-primary"
          note={needsNote}
          isOver={needsIsOver}
        />
        <BucketRow
          label="Keinginan & gaya hidup"
          amount={allocation.wantsAmount}
          pct={wantsPct}
          target={30}
          barClassName="bg-warning"
          note={wantsNote}
          isOver={wantsIsOver}
        />
        <BucketRow
          label="Tabungan & investasi"
          amount={allocation.savingsAmount}
          pct={savingsPct}
          target={20}
          barClassName="bg-info"
          note={savingsNote}
        />
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-border pt-3 text-xs text-muted-foreground">
        <p className="tabular-nums">
          Acuan {formatRupiah(effectiveBaseline)} ({SOURCE_LABEL[baselineSource]})
        </p>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="-my-2 shrink-0 rounded-lg py-3 text-sm font-semibold text-primary hover:underline"
        >
          Ubah acuan
        </button>
      </div>

      <NeedsWantsSavingsModal
        open={showModal}
        onClose={() => setShowModal(false)}
        currentBaseline={effectiveBaseline}
        totalBudgetLimit={totalBudgetLimit}
        onSaved={() => onRefresh?.()}
      />
    </section>
  )
}
