'use client'

import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import { Settings2 } from 'lucide-react'
import { formatRupiah, formatRupiahCompact } from '@/lib/formatters'
import { useDailyBudgetSettings } from '@/hooks/useDailyBudgetSettings'
import { Button } from '@/components/ui/button'
import { Meter } from '@/components/shared/Meter'
import { DailyBudgetModal } from './DailyBudgetModal'
import { cn } from '@/lib/utils'

interface Props {
  todayFoodExpense: number
  todayTotalExpense: number
  safeToSpendDaily: number
  /** How far the month is over budget (spending + unpaid bills); 0 when within it. */
  overBudgetAmount: number
  /** The month's budget is used up exactly: nothing left, but not over. */
  budgetExhausted?: boolean
  /** False when the user has no monthly category budget at all. */
  hasMonthlyBudget?: boolean
}

function BudgetRow({
  label,
  spent,
  limit,
  note,
  monthOverBudget = false,
}: {
  label: string
  spent: number
  limit: number
  note?: ReactNode
  /** No budget is left to back the limit, so it reads as a target, not as money remaining. */
  monthOverBudget?: boolean
}) {
  const remaining = Math.round((limit - spent) * 100) / 100
  const isOver = remaining < 0
  const isSpent = limit > 0 && remaining === 0
  const pct = limit > 0 ? (spent / limit) * 100 : isOver ? 100 : 0

  return (
    <div className="py-4 first:pt-0 last:pb-0">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm font-medium text-foreground">{label}</p>
        <p
          className={cn(
            'shrink-0 text-sm font-semibold tabular-nums',
            isOver ? 'text-expense' : isSpent ? 'text-warning' : 'text-foreground'
          )}
        >
          {isOver
            ? `Lebih ${formatRupiahCompact(-remaining)}`
            : isSpent
            ? 'Anggaran habis'
            : monthOverBudget
            ? `Target ${formatRupiahCompact(limit)}`
            : `Sisa ${formatRupiahCompact(remaining)}`}
        </p>
      </div>
      <div className="mt-2">
        <Meter
          value={pct}
          label={`${label} terpakai`}
          className={isOver ? 'bg-expense' : isSpent || pct > 80 ? 'bg-warning' : 'bg-primary'}
        />
      </div>
      <p className="mt-2 text-xs tabular-nums text-muted-foreground">
        {monthOverBudget && !isOver
          ? `Terpakai hari ini ${formatRupiahCompact(spent)}`
          : `Terpakai ${formatRupiahCompact(spent)} dari ${formatRupiahCompact(limit)}`}
      </p>
      {note && <p className="mt-1 text-xs text-muted-foreground">{note}</p>}
    </div>
  )
}

export function DailyBudgetCard({
  todayFoodExpense,
  todayTotalExpense,
  safeToSpendDaily,
  overBudgetAmount,
  budgetExhausted = false,
  hasMonthlyBudget = true,
}: Props) {
  const { settings, updateSettings } = useDailyBudgetSettings()
  const [modalOpen, setModalOpen] = useState(false)

  const foodLimit = settings.foodDailyLimit
  // safeToSpendDaily already accounts for today's spending, so today's starting
  // allowance is safeToSpendDaily + what was spent today — subtracting today's
  // spending again from the allowance would count it twice.
  const generalLimit = settings.useAutoGeneral
    ? Math.max(safeToSpendDaily + todayTotalExpense, 0)
    : settings.generalDailyLimit
  const isMonthOverBudget = overBudgetAmount > 0
  const noBudgetLeft = isMonthOverBudget || budgetExhausted
  const foodAboveSafe = hasMonthlyBudget && foodLimit > 0 && foodLimit > safeToSpendDaily

  return (
    <section
      aria-labelledby="daily-budget-title"
      className="h-full rounded-xl border border-border bg-card p-4 md:p-5"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 id="daily-budget-title" className="text-base font-semibold text-foreground">
          Anggaran hari ini
        </h2>
        <Button
          type="button"
          variant="ghost"
          onClick={() => setModalOpen(true)}
          className="-my-2 -mr-2 h-11 rounded-lg px-3 text-muted-foreground md:h-9"
        >
          <Settings2 className="h-4 w-4" aria-hidden="true" />
          <span>Atur</span>
        </Button>
      </div>

      <div className="divide-y divide-border">
        <BudgetRow
          label="Makanan & minuman"
          spent={todayFoodExpense}
          limit={foodLimit}
          monthOverBudget={noBudgetLeft}
          note={
            foodAboveSafe &&
            (noBudgetLeft
              ? `Anggaran bulan ini sudah ${isMonthOverBudget ? 'terlampaui' : 'habis'}, jadi target makan ini tidak lagi tertutup anggaran.`
              : `Target makan lebih besar dari batas aman hari ini (${formatRupiahCompact(safeToSpendDaily)}).`)
          }
        />

        {settings.useAutoGeneral && !hasMonthlyBudget ? (
          <div className="pt-4">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-sm font-medium text-foreground">Total hari ini</p>
              <p className="text-sm font-semibold tabular-nums text-foreground">
                {formatRupiahCompact(todayTotalExpense)}
              </p>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Belum ada batas harian.{' '}
              <Link href="/budgets" className="font-semibold text-primary underline underline-offset-2">
                Atur anggaran bulanan
              </Link>{' '}
              supaya batasnya dihitung otomatis.
            </p>
          </div>
        ) : settings.useAutoGeneral && isMonthOverBudget ? (
          <div className="pt-4">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <p className="text-sm font-medium text-foreground">Status bulan ini</p>
              <p className="text-sm font-semibold tabular-nums text-expense">
                Melebihi anggaran {formatRupiah(overBudgetAmount)}
              </p>
            </div>
            <p className="mt-2 text-xs tabular-nums text-muted-foreground">
              Terpakai hari ini {formatRupiahCompact(todayTotalExpense)}. Tidak ada batas aman harian karena anggaran
              bulan ini sudah terlampaui.
            </p>
          </div>
        ) : settings.useAutoGeneral && budgetExhausted ? (
          <div className="pt-4">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <p className="text-sm font-medium text-foreground">Status bulan ini</p>
              <p className="text-sm font-semibold text-warning">Anggaran habis</p>
            </div>
            <p className="mt-2 text-xs tabular-nums text-muted-foreground">
              Terpakai hari ini {formatRupiahCompact(todayTotalExpense)}. Tidak ada sisa untuk dibelanjakan karena
              anggaran bulan ini sudah habis.
            </p>
          </div>
        ) : (
          <BudgetRow
            label="Total hari ini"
            spent={todayTotalExpense}
            limit={generalLimit}
            monthOverBudget={noBudgetLeft}
            note={settings.useAutoGeneral ? 'Batas otomatis dari sisa anggaran bulan ini.' : undefined}
          />
        )}
      </div>

      <DailyBudgetModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        settings={settings}
        onSave={updateSettings}
      />
    </section>
  )
}
