'use client'

import React, { useState, useEffect } from 'react'
import { Loader2, Trash2 } from 'lucide-react'
import { BudgetWithSpending } from '@/types'
import { formatRupiah } from '@/lib/formatters'
import { updateBudget, deleteBudget } from '@/lib/queries'
import { triggerRefresh } from '@/lib/realtimeEvents'
import { FIELD_CLASS, FormDialog, FormError, FormField } from '@/components/shared/FormDialog'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface Props {
  budget: BudgetWithSpending | null
  open: boolean
  onClose: () => void
  onSaved: () => void
}

export function EditBudgetModal({ budget, open, onClose, onSaved }: Props) {
  const [limitAmount, setLimitAmount] = useState('')
  const [loading, setLoading] = useState(false)
  const [deleting, setDeleting] = useState(false)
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
      setError('Pagu anggaran harus lebih dari 0')
      return
    }

    setLoading(true)
    setError('')
    try {
      await updateBudget(budget!.id, numLimit)
      triggerRefresh()
      onSaved()
      onClose()
    } catch (err: any) {
      setError(err?.message || 'Gagal mengubah anggaran')
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete() {
    if (!confirm(`Hapus anggaran "${budget!.category}" untuk bulan ${budget!.month_year}?`)) {
      return
    }

    setDeleting(true)
    setError('')
    try {
      await deleteBudget(budget!.id)
      triggerRefresh()
      onSaved()
      onClose()
    } catch (err: any) {
      setError(err?.message || 'Gagal menghapus anggaran')
    } finally {
      setDeleting(false)
    }
  }

  const busy = loading || deleting

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      busy={busy}
      title="Ubah anggaran"
      description={`${budget.category}, bulan ${budget.month_year}`}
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
            onClick={handleDelete}
            disabled={busy}
            className="h-11 text-expense hover:bg-expense/10"
          >
            {deleting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            )}
            Hapus
          </Button>
          <Button type="submit" disabled={busy} className="h-11 flex-1 shadow-none">
            {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {loading ? 'Menyimpan...' : 'Simpan'}
          </Button>
        </div>
      </form>
    </FormDialog>
  )
}
