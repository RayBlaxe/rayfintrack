'use client'

import React, { useEffect, useId, useState } from 'react'
import { Loader2, Plus, ReceiptText } from 'lucide-react'
import { BillCycle } from '@/types'
import { BillPreset, MAX_TRANSACTION_AMOUNT } from '@/lib/constants'
import { insertRecurringBill } from '@/lib/queries'
import { triggerRefresh } from '@/lib/realtimeEvents'
import { useAccounts } from '@/hooks/useAccounts'
import {
  BillFormFields,
  BillFormValues,
  BillModalShell,
  ModalCloseButton,
} from './BillFormFields'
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
  const titleId = useId()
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
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Gagal menambahkan tagihan baru'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <BillModalShell open={open} onClose={onClose} titleId={titleId}>
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-2xl bg-emerald-500/10 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <ReceiptText className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2
              id={titleId}
              className="text-base font-bold text-slate-900 dark:text-slate-100"
            >
              {initialPreset?.bill_type === 'SUBSCRIPTION'
                ? 'Tambah Langganan Baru'
                : 'Tambah Tagihan Baru'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Catat tagihan rutin, cicilan, atau langganan berkala
            </p>
          </div>
        </div>
        <ModalCloseButton onClose={onClose} />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <BillFormFields
          values={values}
          accounts={accounts}
          error={error}
          onChange={handleChange}
          onCycleChange={handleCycleChange}
          onClearError={() => setError('')}
        />

        <button
          type="submit"
          disabled={loading}
          className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-all disabled:opacity-50 active:scale-[0.98]"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Simpan Tagihan</span>
            </>
          )}
        </button>
      </form>
    </BillModalShell>
  )
}
