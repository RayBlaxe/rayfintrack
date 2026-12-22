'use client'

import { useState } from 'react'
import { formatRupiah, formatRupiahCompact } from '@/lib/formatters'
import type { Budget503020Result } from '@/lib/financialEngine'
import type { ExpenseBucket } from '@/lib/categoryBuckets'
import { Meter } from '@/components/shared/Meter'
import { NeedsWantsSavingsModal } from '@/components/dashboard/NeedsWantsSavingsModal'
import { cn } from '@/lib/utils'

const SOURCE_LABEL: Record<Budget503020Result['baselineSource'], string> = {
  USER_TARGET: 'target custom',
  BUDGET_SUM: 'total limit anggaran',
  REALIZED_INCOME: 'pemasukan tercatat',
  DEFAULT: 'bawaan, belum diatur',
}

interface BucketItem {
  label: string
  amount: number
}

interface BucketRowProps {
  label: string
  amount: number
  pct: number
  target: number
  targetAmount: number
  barClassName: string
  note: string
  isOver?: boolean
  /** Turns on the detailed layout: full amounts, target in rupiah, and these items. */
  items?: BucketItem[]
}

function BucketRow({
  label,
  amount,
  pct,
  target,
  targetAmount,
  barClassName,
  note,
  isOver = false,
  items,
}: BucketRowProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm font-medium text-foreground">{label}</p>
        <p className="shrink-0 text-sm tabular-nums">
          <span className={cn('font-semibold', isOver ? 'text-expense' : 'text-foreground')}>
            {items ? formatRupiah(amount) : formatRupiahCompact(amount)}
          </span>{' '}
          <span className="text-muted-foreground">{pct.toFixed(0)}%</span>
        </p>
      </div>
      <Meter
        value={pct}
        label={label}
        className={isOver ? 'bg-expense' : barClassName}
        target={target}
        showOverflow
      />
      <div className="flex justify-between gap-3 text-xs text-muted-foreground">
        <span className="tabular-nums">
          Target {target}%{items && ` (${formatRupiah(targetAmount)})`}
        </span>
        <span className={cn('text-right', isOver && 'font-medium text-expense')}>{note}</span>
      </div>
      {items && (
        <ul className="space-y-1.5 pt-2 text-sm">
          {items.length === 0 ? (
            <li className="text-muted-foreground">Belum ada catatan di pos ini.</li>
          ) : (
            items.map((item) => (
              <li key={item.label} className="flex justify-between gap-3">
                <span className="truncate text-muted-foreground">{item.label}</span>
                <span className="shrink-0 tabular-nums text-foreground">{formatRupiah(item.amount)}</span>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  )
}

interface AllocationDetailsProps {
  /** Output of compute503020 — this component never derives ratios itself. */
  allocation: Budget503020Result
  /** Monthly budget total, offered as a shortcut when editing the baseline. */
  totalBudgetLimit: number
  /** Months the allocation spans, and the baseline of one of them ("Ubah acuan" edits a monthly amount). */
  months?: number
  monthlyBaseline?: number
  /** Largest items per bucket. Switches to the detailed layout. */
  topItems?: Record<ExpenseBucket, BucketItem[]>
  /** Layout of the three buckets. */
  className?: string
  onRefresh?: () => void
}

/** The three buckets and the baseline they are measured against, without a card around them. */
export function AllocationDetails({
  allocation,
  totalBudgetLimit,
  months = 1,
  monthlyBaseline = allocation.effectiveBaseline,
  topItems,
  className = 'space-y-5',
  onRefresh,
}: AllocationDetailsProps) {
  const [showModal, setShowModal] = useState(false)

  const {
    effectiveBaseline,
    baselineSource,
    needsPctOfBaseline: needsPct,
    wantsPctOfBaseline: wantsPct,
    savingsPctOfBaseline: savingsPct,
    needsPacingStatus,
  } = allocation

  // The gap between two percentages is in points, not percent.
  const pointsOver = (points: number) => (points < 1 ? '<1' : points.toFixed(0))

  const needsIsOver = needsPct > 50
  const needsNote = needsIsOver
    ? `${pointsOver(needsPct - 50)} poin di atas batas alokasi`
    : needsPacingStatus !== 'ON_TRACK'
    ? 'Mendekati batas alokasi'
    : 'Aman'

  const wantsIsOver = wantsPct > 30
  const wantsNote = wantsIsOver ? `${pointsOver(wantsPct - 30)} poin di atas target` : 'Terkendali'

  const savingsNote =
    savingsPct > 100
      ? 'Termasuk surplus pemasukan di atas acuan'
      : savingsPct >= 20
      ? 'Optimal'
      : 'Di bawah target'

  return (
    <>
      <div className={className}>
        <BucketRow
          label="Kebutuhan pokok"
          amount={allocation.needsAmount}
          pct={needsPct}
          target={50}
          targetAmount={allocation.needsTarget}
          barClassName="bg-primary"
          note={needsNote}
          isOver={needsIsOver}
          items={topItems?.needs}
        />
        <BucketRow
          label="Keinginan & gaya hidup"
          amount={allocation.wantsAmount}
          pct={wantsPct}
          target={30}
          targetAmount={allocation.wantsTarget}
          barClassName="bg-warning"
          note={wantsNote}
          isOver={wantsIsOver}
          items={topItems?.wants}
        />
        <BucketRow
          label="Tabungan & investasi"
          amount={allocation.savingsAmount}
          pct={savingsPct}
          target={20}
          targetAmount={allocation.savingsTarget}
          barClassName="bg-info"
          note={savingsNote}
          items={topItems?.savings}
        />
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-border pt-3 text-xs text-muted-foreground">
        <p className="tabular-nums">
          Acuan {formatRupiah(effectiveBaseline)} ({SOURCE_LABEL[baselineSource]}
          {months > 1 && `, ${months} × ${formatRupiah(monthlyBaseline)}`})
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
        currentBaseline={monthlyBaseline}
        totalBudgetLimit={totalBudgetLimit}
        onSaved={() => onRefresh?.()}
      />
    </>
  )
}

interface Props extends Pick<AllocationDetailsProps, 'allocation' | 'totalBudgetLimit' | 'onRefresh'> {
  daysInMonth: number
  currentDay: number
  /** True when viewing an already-completed month (no pacing / "Hari ke-X"). */
  isPastMonth?: boolean
}

/** The 50/30/20 card on the dashboard. */
export function NeedsWantsSavings({ daysInMonth, currentDay, isPastMonth = false, ...details }: Props) {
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
      <AllocationDetails {...details} />
    </section>
  )
}
