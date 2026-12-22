'use client'

import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { FIELD_CLASS, FormDialog, FormField } from '@/components/shared/FormDialog'
import { Button } from '@/components/ui/button'
import { showToast } from '@/components/ui/toast'
import { MAX_TRANSACTION_AMOUNT } from '@/lib/constants'
import { friendlyTransactionError } from '@/lib/errorMessages'
import { extractDigits, formatAmountInput, formatRupiah } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { Goal } from '@/types'

interface Props {
  goal: Goal
  onClose: () => void
  /** Saves the goal's new total, not the amount added. */
  onUpdateAmount: (id: string, amount: number) => Promise<void>
}

/** Adds money to a goal. Mount it only while a goal is being topped up. */
export function TopUpGoalModal({ goal, onClose, onUpdateAmount }: Props) {
  const [digits, setDigits] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const added = Number(digits)
  const remaining = Math.max(goal.target_amount - goal.current_amount, 0)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!Number.isFinite(added) || added <= 0) {
      setError('Nominal setoran harus lebih dari 0.')
      return
    }
    if (added > remaining) {
      setError(`Nominal melebihi sisa target (${formatRupiah(remaining)}).`)
      return
    }
    const newTotal = goal.current_amount + added
    if (newTotal > MAX_TRANSACTION_AMOUNT) {
      setError('Nominal terlalu besar. Maksimal Rp 9.999.999.999.999.')
      return
    }

    setSaving(true)
    setError('')
    try {
      await onUpdateAmount(goal.id, newTotal)
      showToast(
        newTotal >= goal.target_amount
          ? `Target "${goal.title}" tercapai! 🎉`
          : `Setoran ${formatRupiah(added)} ditambahkan ke "${goal.title}"`
      )
      onClose()
    } catch (err) {
      setError(friendlyTransactionError(err, 'Gagal menyimpan setoran'))
      setSaving(false)
    }
  }

  return (
    <FormDialog
      open
      onClose={onClose}
      busy={saving}
      title={`Setor ke ${goal.title}`}
      description={`Terkumpul ${formatRupiah(goal.current_amount)} dari ${formatRupiah(goal.target_amount)}`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField
          label="Jumlah setoran (Rp)"
          error={error}
          hint={
            added > 0
              ? `Terkumpul setelah setor ${formatRupiah(goal.current_amount + added)}`
              : `Sisa ${formatRupiah(remaining)} lagi untuk mencapai target`
          }
        >
          <input
            name="amount"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={formatAmountInput(digits)}
            onChange={(e) => {
              setDigits(extractDigits(e.target.value).slice(0, 13))
              if (error) setError('')
            }}
            placeholder="500.000"
            className={cn(FIELD_CLASS, 'font-semibold tabular-nums')}
          />
        </FormField>

        <Button type="submit" disabled={saving} className="h-11 w-full rounded-lg shadow-none">
          {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {saving ? 'Menyimpan...' : 'Simpan setoran'}
        </Button>
      </form>
    </FormDialog>
  )
}
