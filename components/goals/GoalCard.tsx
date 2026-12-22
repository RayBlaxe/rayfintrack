'use client'

import { useId, useState } from 'react'
import { motion } from 'framer-motion'
import { Goal } from '@/types'
import { GOAL_CATEGORY_LABELS, MAX_TRANSACTION_AMOUNT } from '@/lib/constants'
import { formatRupiah, formatRupiahCompact, deadlineDaysLeft, formatAmountInput, extractDigits } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { CheckCircle2, Clock, Pencil, Plus, Trash2 } from 'lucide-react'
import { Meter } from '@/components/shared/Meter'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { showToast } from '@/components/ui/toast'

interface Props {
  goal: Goal
  index: number
  onUpdateAmount: (id: string, amount: number) => Promise<void> | void
  onEdit?: (goal: Goal) => void
  onDelete?: (id: string, title: string) => void
}

export function GoalCard({ goal, index, onUpdateAmount, onEdit, onDelete }: Props) {
  const [topUpOpen, setTopUpOpen] = useState(false)
  const [topUpDigits, setTopUpDigits] = useState('')
  const [topUpError, setTopUpError] = useState('')
  const [savingTopUp, setSavingTopUp] = useState(false)

  const pct = Math.min((goal.current_amount / Math.max(goal.target_amount, 1)) * 100, 100)
  const daysLeft = deadlineDaysLeft(goal.deadline)
  const remaining = Math.max(goal.target_amount - goal.current_amount, 0)
  const topUpInputId = useId()

  async function handleSaveTopUp(e: React.FormEvent) {
    e.preventDefault()
    const addAmt = Number(topUpDigits)
    if (!Number.isFinite(addAmt) || addAmt <= 0) {
      setTopUpError('Nominal setoran harus lebih dari 0.')
      return
    }
    if (addAmt > remaining) {
      setTopUpError(`Nominal melebihi sisa target (${formatRupiah(remaining)}).`)
      return
    }
    const newTotal = goal.current_amount + addAmt
    if (newTotal > MAX_TRANSACTION_AMOUNT) {
      setTopUpError('Nominal terlalu besar. Maksimal Rp 9.999.999.999.999.')
      return
    }
    setSavingTopUp(true)
    setTopUpError('')
    try {
      await onUpdateAmount(goal.id, newTotal)
      showToast(
        newTotal >= goal.target_amount
          ? `Target "${goal.title}" tercapai! 🎉`
          : `Setoran ${formatRupiah(addAmt)} ditambahkan ke "${goal.title}"`
      )
      setTopUpDigits('')
      setTopUpOpen(false)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal menyimpan setoran'
      setTopUpError(message)
    } finally {
      setSavingTopUp(false)
    }
  }

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: index * 0.05 }}
        className={cn(
          'rounded-xl border bg-card p-4 md:p-5',
          goal.is_achieved ? 'border-income/40' : 'border-border'
        )}
      >
        <div className="flex items-start gap-4">
          <span
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-xl"
          >
            {goal.icon}
          </span>

          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="break-words text-sm font-semibold leading-tight text-foreground">{goal.title}</h3>
                <p className="mt-0.5 text-xs text-muted-foreground">{GOAL_CATEGORY_LABELS[goal.category] ?? goal.category}</p>
              </div>
              <div className="flex items-center gap-0.5 flex-shrink-0">
                {goal.is_achieved && (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-income" aria-label="Tercapai" />
                )}
                {onEdit && (
                  <button
                    type="button"
                    onClick={() => onEdit(goal)}
                    className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground md:h-9 md:w-9"
                    title="Edit goal"
                    aria-label={`Edit goal ${goal.title}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                )}
                {onDelete && (
                  <button
                    type="button"
                    onClick={() => onDelete(goal.id, goal.title)}
                    className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-expense/10 hover:text-expense md:h-9 md:w-9"
                    title="Hapus goal"
                    aria-label={`Hapus goal ${goal.title}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Progress text */}
            <div className="mt-3">
              <div className="mb-2 flex items-baseline gap-1.5 tabular-nums">
                <span className="text-base font-semibold text-foreground">{formatRupiahCompact(goal.current_amount)}</span>
                <span className="text-xs text-muted-foreground">/ {formatRupiahCompact(goal.target_amount)}</span>
                <span className="ml-auto text-xs text-muted-foreground">{pct.toFixed(0)}%</span>
              </div>
              <Meter value={pct} label={`Progres ${goal.title}`} className="bg-info" />
            </div>

            {/* Deadline + action button */}
            <div className="flex items-center justify-between gap-3 mt-3 pt-1">
              <div className="flex items-center gap-2 min-w-0">
                {daysLeft !== null && (
                  <div className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <span className={cn(
                      'whitespace-nowrap text-xs',
                      daysLeft < 30 ? 'font-semibold text-expense' : 'text-muted-foreground'
                    )}>
                      {daysLeft > 0 ? `${daysLeft} hari lagi` : 'Jatuh tempo lewat'}
                    </span>
                  </div>
                )}
                {!goal.is_achieved && (
                  <span className="truncate text-xs tabular-nums text-muted-foreground">
                    Sisa {formatRupiahCompact(remaining)}
                  </span>
                )}
              </div>

              {!goal.is_achieved && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => { setTopUpOpen(true); setTopUpError('') }}
                  aria-label={`Tabung ke ${goal.title}`}
                  className="h-11 shrink-0 rounded-lg px-3 shadow-none md:h-9"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Tabung
                </Button>
              )}
            </div>
          </div>
        </div>
      </motion.div>

      {/* Top up modal */}
      <Dialog open={topUpOpen} onOpenChange={(v) => { if (!v) { setTopUpOpen(false); setTopUpError('') } }}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-sm">
          <DialogHeader className="pr-10">
            <DialogTitle>Setor ke {goal.title}</DialogTitle>
            <DialogDescription className="tabular-nums">
              Terkumpul {formatRupiah(goal.current_amount)} dari {formatRupiah(goal.target_amount)}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveTopUp} className="space-y-4">
            <div>
              <label htmlFor={topUpInputId} className="mb-1.5 block text-sm font-medium text-foreground">
                Jumlah setoran (ditambahkan ke terkumpul)
              </label>
              <Input
                id={topUpInputId}
                type="text"
                inputMode="numeric"
                value={formatAmountInput(topUpDigits)}
                onChange={(e) => {
                  setTopUpDigits(extractDigits(e.target.value).slice(0, 13))
                  if (topUpError) setTopUpError('')
                }}
                placeholder="500.000"
                autoFocus
              />
              {topUpDigits && Number(topUpDigits) > 0 && (
                <p className="mt-1.5 text-xs tabular-nums text-muted-foreground">
                  Terkumpul setelah setor: <span className="font-semibold text-foreground">{formatRupiah(goal.current_amount + Number(topUpDigits))}</span>
                </p>
              )}
              {topUpError && (
                <p role="alert" className="mt-1.5 text-sm text-expense">{topUpError}</p>
              )}
            </div>
            <Button type="submit" disabled={savingTopUp} className="h-11 w-full shadow-none">
              {savingTopUp ? 'Menyimpan...' : 'Simpan setoran'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
