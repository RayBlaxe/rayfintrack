'use client'

import React, { useState, useEffect, useRef } from 'react'
import { Loader2, Trash2 } from 'lucide-react'
import { Transaction } from '@/types'
import { updateTransaction, deleteTransactionWithSnapshot } from '@/lib/queries'
import { triggerRefresh } from '@/lib/realtimeEvents'
import { showToast } from '@/components/ui/toast'
import { Button } from '@/components/ui/button'
import { FIXED_FOOTER_DIALOG, FormDialog, FormError } from '@/components/shared/FormDialog'
import { TransactionFormFields } from '@/components/transactions/TransactionFormFields'
import {
  clearEditedErrors,
  focusFirstInvalid,
  getTodayDateString,
  toTransactionPayload,
  validateTransactionForm,
  type TransactionFormErrors,
  type TransactionFormValues,
} from '@/components/transactions/transactionForm'
import { friendlyTransactionError } from '@/lib/errorMessages'
import { useCategories } from '@/hooks/useCategories'
import { useAccounts } from '@/hooks/useAccounts'

interface Props {
  transaction: Transaction | null
  open: boolean
  onClose: () => void
  onSaved: () => void
}

function valuesFrom(transaction: Transaction | null): TransactionFormValues {
  return {
    flowType: transaction?.flow_type || 'EXPENSE',
    amount: String(transaction?.amount || 0),
    category: transaction?.category || 'Makanan & Minuman',
    subcategory: transaction?.subcategory || '',
    sourceAccount: transaction?.source_account || '',
    destinationAccount: transaction?.destination_account || '',
    transactionDate: transaction?.transaction_date?.slice(0, 10) || getTodayDateString(),
    merchantName: transaction?.merchant_name || '',
    description: transaction?.description || '',
  }
}

export function EditTransactionModal({ transaction, open, onClose, onSaved }: Props) {
  const { categories } = useCategories()
  const { accounts } = useAccounts()
  const accountNames = accounts.map((a) => a.account_name as string)
  const formRef = useRef<HTMLFormElement>(null)

  const [values, setValues] = useState<TransactionFormValues>(() => valuesFrom(transaction))
  const [errors, setErrors] = useState<TransactionFormErrors>({})
  const [formError, setFormError] = useState('')
  const [loading, setLoading] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (transaction) {
      setValues(valuesFrom(transaction))
      setErrors({})
      setFormError('')
      setConfirmDelete(false)
    }
  }, [transaction, open])

  if (!transaction) return null

  const handleChange = (patch: Partial<TransactionFormValues>) => {
    setValues((prev) => ({ ...prev, ...patch }))
    setErrors((prev) => clearEditedErrors(prev, patch))
    setFormError('')
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()

    const nextErrors = validateTransactionForm(values, accountNames)
    setErrors(nextErrors)
    setFormError('')
    if (Object.keys(nextErrors).length > 0) {
      focusFirstInvalid(formRef.current)
      return
    }

    setLoading(true)
    try {
      await updateTransaction(transaction!.id, toTransactionPayload(values) as Partial<Transaction>)
      triggerRefresh()
      onSaved()
      showToast('Perubahan transaksi disimpan')
      onClose()
    } catch (err: any) {
      setFormError(friendlyTransactionError(err, 'Gagal memperbarui transaksi'))
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete() {
    if (!transaction) return
    setDeleting(true)
    setFormError('')
    try {
      await deleteTransactionWithSnapshot(transaction.id)
      triggerRefresh()
      onSaved()
      showToast('Transaksi dihapus')
      onClose()
    } catch (err: any) {
      setFormError(friendlyTransactionError(err, 'Gagal menghapus transaksi'))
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
      title="Edit transaksi"
      description="Ubah nominal, kategori, tanggal, atau rekening"
      className={FIXED_FOOTER_DIALOG}
    >
      <form ref={formRef} noValidate onSubmit={handleSave} className="-mx-6 flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-5 pt-1">
          <TransactionFormFields
            values={values}
            errors={errors}
            onChange={handleChange}
            categories={categories}
            walletNames={accountNames}
            onLeave={onClose}
          />
        </div>

        <div className="shrink-0 space-y-3 border-t border-border px-6 pt-4">
          <FormError message={formError} />
          {confirmDelete ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium text-foreground">Hapus transaksi ini?</p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  disabled={deleting}
                  onClick={() => setConfirmDelete(false)}
                  className="h-11 rounded-lg"
                >
                  Tidak
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={busy}
                  onClick={handleDelete}
                  className="h-11 rounded-lg bg-expense/10 text-expense hover:bg-expense/20 hover:text-expense"
                >
                  {deleting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  )}
                  Ya, hapus
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex gap-2">
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={() => setConfirmDelete(true)}
                className="h-11 rounded-lg text-expense hover:bg-expense/10 hover:text-expense"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Hapus
              </Button>
              <Button type="submit" disabled={busy} className="h-11 flex-1 rounded-lg shadow-none">
                {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {loading ? 'Menyimpan...' : 'Simpan perubahan'}
              </Button>
            </div>
          )}
        </div>
      </form>
    </FormDialog>
  )
}
