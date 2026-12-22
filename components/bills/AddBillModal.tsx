'use client'

import React, { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { BillCycle } from '@/types'
import { BillPreset, MAX_TRANSACTION_AMOUNT } from '@/lib/constants'
import { friendlyTransactionError } from '@/lib/errorMessages'
import { insertRecurringBill } from '@/lib/queries'
import { triggerRefresh } from '@/lib/realtimeEvents'
import { useAccounts } from '@/hooks/useAccounts'
import { FIXED_FOOTER_DIALOG, FormDialog, FormError } from '@/components/shared/FormDialog'
import { Button } from '@/components/ui/button'
import { BillFormFields, BillFormValues } from './BillFormFields'
import { getDefaultDueDateForCycle } from './billFormHelpers'

interface AddBillModalProps {
  open: boolean
  onClose: () => void
  onCreated: () => void
  initialPreset?: Partial<BillPreset> | null
}

function buildInitialValues(preset?: Partial<BillPreset> | null): BillFormValues {
  const cycle = preset?.cycle ?? 'MONTHLY'
  return {
    name: preset?.name ?? '',
    provider: preset?.provider ?? '',
    bill_type: preset?.bill_type ?? 'UTILITY',
    amountDigits: '',
    cycle,
    due_date: getDefaultDueDateForCycle(cycle),
    reminder_days_before: '3',
    autopay: false,
    source_account: '',
    status: 'ACTIVE',
    notes: '',
  }
}

export function AddBillModal({
  open,
  onClose,
  onCreated,
  initialPreset,
}: AddBillModalProps) {
  const { accounts } = useAccounts()
  const [values, setValues] = useState<BillFormValues>(() =>
    buildInitialValues(initialPreset)
  )
  const [dueDateEdited, setDueDateEdited] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) {
      setValues(buildInitialValues(initialPreset))
      setDueDateEdited(false)
      setError('')
    }
  }, [open, initialPreset])

  function handleChange<K extends keyof BillFormValues>(
    key: K,
    value: BillFormValues[K]
  ) {
    if (key === 'due_date') {
      setDueDateEdited(true)
    }
    setValues((prev) => ({ ...prev, [key]: value }))
    setError('')
  }

  function handleCycleChange(nextCycle: BillCycle) {
    setValues((prev) => ({
      ...prev,
      cycle: nextCycle,
      due_date: dueDateEdited
        ? prev.due_date
        : getDefaultDueDateForCycle(nextCycle),
    }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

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
      await insertRecurringBill({
        name: trimmedName,
        provider: trimmedProvider,
        bill_type: values.bill_type,
        amount: numAmount,
        cycle: values.cycle,
        due_date: values.due_date,
        reminder_days_before: reminderDays,
        autopay: values.autopay,
        source_account: values.source_account || null,
        notes: values.notes.trim() || null,
      })
      triggerRefresh()
      onCreated()
      onClose()
    } catch (err) {
      setError(friendlyTransactionError(err, 'Gagal menambahkan tagihan baru'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      busy={loading}
      title={initialPreset?.bill_type === 'SUBSCRIPTION' ? 'Tambah langganan' : 'Tambah tagihan'}
      description="Tagihan rutin, cicilan, atau langganan berkala"
      className={FIXED_FOOTER_DIALOG}
    >
      <form onSubmit={handleSubmit} className="-mx-6 flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-5 pt-1">
          <BillFormFields
            values={values}
            accounts={accounts}
            onChange={handleChange}
            onCycleChange={handleCycleChange}
          />
        </div>

        <div className="shrink-0 space-y-3 border-t border-border px-6 pt-4">
          <FormError message={error} />
          <Button type="submit" disabled={loading} className="h-11 w-full rounded-lg shadow-none">
            {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {loading ? 'Menyimpan...' : 'Simpan tagihan'}
          </Button>
        </div>
      </form>
    </FormDialog>
  )
}
