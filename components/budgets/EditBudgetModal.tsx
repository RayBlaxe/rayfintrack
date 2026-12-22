'use client'

import React, { useState, useEffect } from 'react'
import { Loader2, Trash2 } from 'lucide-react'
import { BudgetWithSpending } from '@/types'
import { friendlyTransactionError } from '@/lib/errorMessages'
import { formatRupiah } from '@/lib/formatters'
import { updateBudget } from '@/lib/queries'
import { triggerRefresh } from '@/lib/realtimeEvents'
import { FIELD_CLASS, FormDialog, FormError, FormField } from '@/components/shared/FormDialog'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface Props {
  budget: BudgetWithSpending | null
  /** The month as shown to the user, e.g. "Desember 2026". */
  monthLabel: string
  open: boolean
  onClose: () => void
  onSaved: () => void
  /** Asks for confirmation and deletes; the page owns that dialog. */
  onDelete: (budget: BudgetWithSpending) => void
}

export function EditBudgetModal({ budget, monthLabel, open, onClose, onSaved, onDelete }: Props) {
  const [limitAmount, setLimitAmount] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (budget) {
      setLimitAmount(String(budget.limit_amount))
      setError('')
    }
  }, [budget])

  if (!budget) return null

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault()
    const numLimit = Number(limitAmount)
    if (isNaN(numLimit) || numLimit <= 0) {
      setError('Limit anggaran harus lebih dari 0')
      return
    }

    setLoading(true)
    setError('')
    try {
      await updateBudget(budget!.id, numLimit)
      triggerRefresh()
      onSaved()
      onClose()
    } catch (err) {
      setError(friendlyTransactionError(err, 'Gagal mengubah anggaran'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      busy={loading}
      title="Edit anggaran"
      description={`${budget.category}, ${monthLabel}`}
    >
      <form onSubmit={handleUpdate} className="space-y-4">
        <FormField label="Limit anggaran (Rp)" hint={`Sudah terpakai ${formatRupiah(budget.spent)}`}>
          <input
            type="number"
            min="1000"
            step="1000"
            value={limitAmount}
            onChange={(e) => {
              setLimitAmount(e.target.value)
              if (error) setError('')
            }}
            className={cn(FIELD_CLASS, 'font-semibold tabular-nums')}
            required
          />
        </FormField>

        <FormError message={error} />

        <div className="flex gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => onDelete(budget)}
            disabled={loading}
            className="h-11 rounded-lg text-expense hover:bg-expense/10 hover:text-expense"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Hapus
          </Button>
          <Button type="submit" disabled={loading} className="h-11 flex-1 rounded-lg shadow-none">
            {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {loading ? 'Menyimpan...' : 'Simpan perubahan'}
          </Button>
        </div>
      </form>
    </FormDialog>
  )
}
