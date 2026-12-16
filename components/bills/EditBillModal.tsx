'use client'

import React, { useEffect, useId, useState } from 'react'
import { Loader2, Save, Trash2 } from 'lucide-react'
import { BillWithMeta } from '@/types'
import { MAX_TRANSACTION_AMOUNT } from '@/lib/constants'
import { deleteRecurringBill, updateRecurringBill } from '@/lib/queries'
import { triggerRefresh } from '@/lib/realtimeEvents'
import { useAccounts } from '@/hooks/useAccounts'
import {
  BillFormFields,
  BillFormValues,
  BillModalShell,
  ModalCloseButton,
} from './BillFormFields'
import { ProviderLogo } from './ProviderLogo'
import { numberToAmountDigits } from './billFormHelpers'

interface EditBillModalProps {
  bill: BillWithMeta | null
  open: boolean
  onClose: () => void
  onSaved: () => void
}

function billToFormValues(bill: BillWithMeta): BillFormValues {
  return {
    name: bill.name,
    provider: bill.provider,
    bill_type: bill.bill_type,
    amountDigits: numberToAmountDigits(bill.amount),
    cycle: bill.cycle,
    due_date: bill.due_date.slice(0, 10),
    reminder_days_before: String(bill.reminder_days_before ?? 3),
    autopay: bill.autopay,
    source_account: bill.source_account ?? '',
    status: bill.status,
    notes: bill.notes ?? '',
  }
}

export function EditBillModal({
  bill,
  open,
  onClose,
  onSaved,
}: EditBillModalProps) {
  const titleId = useId()
  const { accounts } = useAccounts()
  const [values, setValues] = useState<BillFormValues | null>(
    bill ? billToFormValues(bill) : null
  )
  const [loading, setLoading] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (open && bill) {
      setValues(billToFormValues(bill))
      setError('')
    }
  }, [open, bill])

  if (!bill || !values) return null

  function handleChange<K extends keyof BillFormValues>(
    key: K,
    value: BillFormValues[K]
  ) {
    setValues((prev) => (prev ? { ...prev, [key]: value } : prev))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!bill || !values) return

    const trimmedName = values.name.trim()
    const trimmedProvider = values.provider.trim()
    const numAmount = Number(values.amountDigits)
    const reminderDays = Math.max(0, Number(values.reminder_days_before) || 0)

    if (!trimmedName) {
      setError('Nama tagihan wajib diisi')
      return
    }
    if (!trimmedProvider) {
      setError('Nama penyedia / provider wajib diisi')
      return
    }
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setError('Nominal tagihan harus lebih dari 0')
      return
    }
    if (numAmount > MAX_TRANSACTION_AMOUNT) {
      setError('Nominal terlalu besar. Maksimal Rp 9.999.999.999.999.')
      return
    }
    if (!values.due_date) {
      setError('Tanggal jatuh tempo wajib dipilih')
      return
    }

    setLoading(true)
    setError('')
    try {
      await updateRecurringBill(bill.id, {
        name: trimmedName,
        provider: trimmedProvider,
        bill_type: values.bill_type,
        amount: numAmount,
        cycle: values.cycle,
        due_date: values.due_date,
        reminder_days_before: reminderDays,
        autopay: values.autopay,
        source_account: values.source_account || null,
        status: values.status,
        notes: values.notes.trim() || null,
      })
      triggerRefresh()
      onSaved()
      onClose()
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Gagal memperbarui tagihan'
      )
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete() {
    if (!bill) return
    if (!window.confirm(`Hapus tagihan "${bill.name}"?`)) {
      return
    }

    setDeleting(true)
    setError('')
    try {
      await deleteRecurringBill(bill.id)
      triggerRefresh()
      onSaved()
      onClose()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus tagihan')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <BillModalShell open={open} onClose={onClose} titleId={titleId}>
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2.5 min-w-0">
          <ProviderLogo provider={bill.provider} label={bill.name} size="sm" />
          <div className="min-w-0">
            <h2
              id={titleId}
              className="text-base font-bold text-slate-900 dark:text-slate-100 truncate"
            >
              Edit Tagihan
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {bill.name}
            </p>
          </div>
        </div>
        <ModalCloseButton onClose={onClose} />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <BillFormFields
          values={values}
          accounts={accounts}
          showStatus
          error={error}
          onChange={handleChange}
          onClearError={() => setError('')}
        />

        <div className="flex gap-2 pt-2">
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting || loading}
            className="h-11 px-4 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30 text-xs font-bold flex items-center justify-center gap-1.5 transition-all disabled:opacity-50"
          >
            {deleting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Hapus</span>
              </>
            )}
          </button>

          <button
            type="submit"
            disabled={loading || deleting}
            className="flex-1 h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-all disabled:opacity-50 active:scale-[0.98]"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <>
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>Simpan Perubahan</span>
              </>
            )}
          </button>
        </div>
      </form>
    </BillModalShell>
  )
}
