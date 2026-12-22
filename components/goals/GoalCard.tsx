'use client'

import { CheckCircle2, Pencil, Plus, Trash2 } from 'lucide-react'
import { Meter } from '@/components/shared/Meter'
import { Button } from '@/components/ui/button'
import { GOAL_CATEGORY_LABELS } from '@/lib/constants'
import { deadlineDaysLeft, formatDate, formatPercent, formatRupiah } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { Goal } from '@/types'

interface Props {
  goal: Goal
  onTopUp: (goal: Goal) => void
  onEdit: (goal: Goal) => void
  onDelete: (goal: Goal) => void
}

function deadlineStatus(daysLeft: number): { label: string; className?: string } {
  if (daysLeft < 0) return { label: `lewat ${Math.abs(daysLeft)} hari`, className: 'font-medium text-expense' }
  if (daysLeft === 0) return { label: 'hari ini', className: 'font-medium text-warning' }
  return { label: `${daysLeft} hari lagi`, className: daysLeft < 30 ? 'font-medium text-warning' : undefined }
}

/** One goal as a list row. Render inside a <ul>. */
export function GoalCard({ goal, onTopUp, onEdit, onDelete }: Props) {
  const pct = Math.min((goal.current_amount / Math.max(goal.target_amount, 1)) * 100, 100)
  const remaining = Math.max(goal.target_amount - goal.current_amount, 0)
  const daysLeft = deadlineDaysLeft(goal.deadline)
  const status = daysLeft === null || goal.is_achieved ? null : deadlineStatus(daysLeft)

  return (
    <li className="space-y-3 px-4 py-4 md:px-5">
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-lg"
        >
          {goal.icon}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-sm font-semibold text-foreground">{goal.title}</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {GOAL_CATEGORY_LABELS[goal.category] ?? goal.category}
          </p>
        </div>
        <div className="shrink-0 text-right tabular-nums">
          <p className="text-sm font-semibold text-foreground">{formatRupiah(goal.current_amount)}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">dari {formatRupiah(goal.target_amount)}</p>
        </div>
      </div>

      <Meter
        value={pct}
        label={`Progres ${goal.title}`}
        className={goal.is_achieved ? 'bg-income' : 'bg-info'}
      />

      {/* Wraps on phones when the text and the three actions don't fit side by side. */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="text-xs tabular-nums text-muted-foreground">
          {goal.is_achieved ? (
            <p className="flex items-center gap-1.5 font-medium text-income">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Tercapai
            </p>
          ) : (
            <p>
              {formatPercent(pct)} terkumpul, sisa {formatRupiah(remaining)}
            </p>
          )}
          {goal.deadline && (
            <p className="mt-0.5">
              Tenggat {formatDate(goal.deadline.slice(0, 10))}
              {status && (
                <>
                  , <span className={cn(status.className)}>{status.label}</span>
                </>
              )}
            </p>
          )}
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => onEdit(goal)}
            aria-label={`Edit target ${goal.title}`}
            title="Edit"
            className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground md:h-9 md:w-9"
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(goal)}
            aria-label={`Hapus target ${goal.title}`}
            title="Hapus"
            className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-expense/10 hover:text-expense md:h-9 md:w-9"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
          {!goal.is_achieved && (
            <Button
              type="button"
              variant="outline"
              onClick={() => onTopUp(goal)}
              aria-label={`Tabung ke ${goal.title}`}
              className="ml-1 h-11 rounded-lg px-3 shadow-none md:h-9"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tabung
            </Button>
          )}
        </div>
      </div>
    </li>
  )
}
