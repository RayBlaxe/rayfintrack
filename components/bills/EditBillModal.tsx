'use client'

import React, { useEffect, useState } from 'react'
import { Loader2, Trash2 } from 'lucide-react'
import { BillWithMeta } from '@/types'
import { MAX_TRANSACTION_AMOUNT } from '@/lib/constants'
import { friendlyTransactionError } from '@/lib/errorMessages'
import { updateRecurringBill } from '@/lib/queries'
import { triggerRefresh } from '@/lib/realtimeEvents'
import { useAccounts } from '@/hooks/useAccounts'
import { FIXED_FOOTER_DIALOG, FormDialog, FormError } from '@/components/shared/FormDialog'
import { Button } from '@/components/ui/button'
import { BillFormFields, BillFormValues } from './BillFormFields'
import { numberToAmountDigits } from './billFormHelpers'

interface EditBillModalProps {
  bill: BillWithMeta | null
  open: boolean
  onClose: () => void
  onSaved: () => void
  /** Asks for confirmation and deletes; the page owns that dialog. */
  onDelete: (bill: BillWithMeta) => void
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
  onDelete,
}: EditBillModalProps) {
  const { accounts } = useAccounts()
  const [values, setValues] = useState<BillFormValues | null>(
    bill ? billToFormValues(bill) : null
  )
  const [loading, setLoading] = useState(false)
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
    setError('')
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
      setError('Nama penyedia wajib diisi')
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
    } catch (err) {
      setError(friendlyTransactionError(err, 'Gagal memperbarui tagihan'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      busy={loading}
      title="Edit tagihan"
      description={bill.name}
      className={FIXED_FOOTER_DIALOG}
    >
      <form onSubmit={handleSubmit} className="-mx-6 flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-5 pt-1">
          <BillFormFields values={values} accounts={accounts} showStatus onChange={handleChange} />
        </div>

        <div className="shrink-0 space-y-3 border-t border-border px-6 pt-4">
          <FormError message={error} />
          <div className="flex gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={loading}
              onClick={() => onDelete(bill)}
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
        </div>
      </form>
    </FormDialog>
  )
}
