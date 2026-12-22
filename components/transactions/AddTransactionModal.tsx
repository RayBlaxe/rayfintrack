'use client'

import React, { useState, useEffect, useMemo, useRef } from 'react'
import { Loader2 } from 'lucide-react'
import { FlowType } from '@/types'
import { insertClientTransaction } from '@/lib/queries'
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
import { defaultCategoryForFlow, isCategoryAllowedForFlow } from '@/lib/categoryBuckets'
import { useCategories } from '@/hooks/useCategories'
import { useAccounts } from '@/hooks/useAccounts'
import { useUserSettings } from '@/hooks/useUserSettings'
import { useAuth } from '@/context/AuthContext'
import { readLocalLastAccount, writeLocalLastAccount } from '@/lib/userSettings'

interface Props {
  open: boolean
  onClose: () => void
  onSaved?: () => void
  defaultFlowType?: FlowType
}

function blankValues(flowType: FlowType, sourceAccount = ''): TransactionFormValues {
  return {
    flowType,
    amount: '',
    category: defaultCategoryForFlow(flowType),
    subcategory: '',
    sourceAccount,
    destinationAccount: '',
    transactionDate: getTodayDateString(),
    merchantName: '',
    description: '',
  }
}

export function AddTransactionModal({
  open,
  onClose,
  onSaved,
  defaultFlowType = 'EXPENSE',
}: Props) {
  const { user } = useAuth()
  const { categories } = useCategories()
  const { accounts } = useAccounts()
  const { settings: userSettings, updateSettings: updateUserSettings } = useUserSettings()
  const formRef = useRef<HTMLFormElement>(null)
  const accountTouchedRef = useRef(false)

  // Real wallets belonging to the signed-in user (source of truth)
  const accountNames = useMemo(() => accounts.map((a) => a.account_name as string), [accounts])

  const [values, setValues] = useState<TransactionFormValues>(() => blankValues(defaultFlowType))
  const [errors, setErrors] = useState<TransactionFormErrors>({})
  const [formError, setFormError] = useState('')
  const [loading, setLoading] = useState(false)
  const [saveMode, setSaveMode] = useState<'close' | 'again'>('close')

  const { flowType, category, sourceAccount, destinationAccount } = values

  const patchValues = (patch: Partial<TransactionFormValues>) => setValues((prev) => ({ ...prev, ...patch }))

  const handleChange = (patch: Partial<TransactionFormValues>) => {
    if ('sourceAccount' in patch) accountTouchedRef.current = true
    patchValues(patch)
    setErrors((prev) => clearEditedErrors(prev, patch))
    setFormError('')
  }

  // Last-used wallet: synced setting first, then this device, then the first wallet.
  const preferredAccount = () => {
    const candidates = [userSettings.last_used_account, readLocalLastAccount(user?.id)]
    return candidates.find((name) => name && accountNames.includes(name)) || accountNames[0] || ''
  }

  // Reset form when modal opens
  useEffect(() => {
    if (open) {
      accountTouchedRef.current = false
      setValues(blankValues(defaultFlowType || 'EXPENSE', preferredAccount()))
      setErrors({})
      setFormError('')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultFlowType])

  // Keep the selected category consistent with the current flow type.
  useEffect(() => {
    if (!open || isCategoryAllowedForFlow(category, flowType)) return
    patchValues({ category: defaultCategoryForFlow(flowType), subcategory: '' })
  }, [open, flowType, category])

  // Keep source account in sync with the user's actual wallets (handles async load
  // and wallets deleted while the modal was closed).
  useEffect(() => {
    if (!open || accountNames.length === 0) return
    if (!accountNames.includes(sourceAccount)) patchValues({ sourceAccount: preferredAccount() })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, accountNames, sourceAccount, userSettings.last_used_account, user?.id])

  // Adopt the cloud-remembered wallet when it arrives after the modal opened
  // (unless the user has already picked a wallet manually in this session).
  useEffect(() => {
    if (!open || accountTouchedRef.current) return
    const cloudAccount = userSettings.last_used_account
    if (!cloudAccount || !accountNames.includes(cloudAccount)) return
    if (sourceAccount !== cloudAccount) patchValues({ sourceAccount: cloudAccount })
  }, [open, accountNames, sourceAccount, userSettings.last_used_account])

  // Transfer destination must be another wallet that actually exists.
  useEffect(() => {
    if (!open || flowType !== 'TRANSFER_INTERNAL') return
    const candidates = accountNames.filter((n) => n !== sourceAccount)
    if (candidates.length === 0) return
    if (!candidates.includes(destinationAccount)) patchValues({ destinationAccount: candidates[0] })
  }, [open, flowType, accountNames, sourceAccount, destinationAccount])

  async function handleSave(e?: React.FormEvent, mode: 'close' | 'again' = 'close') {
    e?.preventDefault()

    const nextErrors = validateTransactionForm(values, accountNames)
    setErrors(nextErrors)
    setFormError('')
    if (Object.keys(nextErrors).length > 0) {
      focusFirstInvalid(formRef.current)
      return
    }

    setLoading(true)

    try {
      await insertClientTransaction({ ...toTransactionPayload(values), raw_prompt: '[Manual Entry]' })

      triggerRefresh()
      onSaved?.()
      writeLocalLastAccount(user?.id, sourceAccount)
      // Sync last-used wallet to Supabase (falls back to localStorage only).
      void updateUserSettings({ last_used_account: sourceAccount })
      showToast(
        flowType === 'INCOME'
          ? 'Pemasukan berhasil disimpan'
          : flowType === 'TRANSFER_INTERNAL'
          ? 'Transfer berhasil disimpan'
          : 'Transaksi berhasil disimpan'
      )
      if (mode === 'again') {
        // Keep wallet, flow & category for rapid multi-entry.
        patchValues({
          amount: '',
          description: '',
          merchantName: '',
          subcategory: '',
          transactionDate: getTodayDateString(),
        })
        setSaveMode('close')
      } else {
        onClose()
      }
    } catch (err: any) {
      setFormError(friendlyTransactionError(err, 'Gagal menyimpan transaksi'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      busy={loading}
      title="Catat transaksi"
      description="Pengeluaran, pemasukan, atau transfer antar rekening"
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
            quickEntry
            onLeave={onClose}
          />
        </div>

        <div className="shrink-0 space-y-3 border-t border-border px-6 pt-4">
          <FormError message={formError} />
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={loading || accountNames.length === 0}
              onClick={() => {
                setSaveMode('again')
                void handleSave(undefined, 'again')
              }}
              className="h-11 rounded-lg shadow-none"
            >
              {loading && saveMode === 'again' ? 'Menyimpan...' : 'Simpan & tambah lagi'}
            </Button>
            <Button
              type="submit"
              disabled={loading || accountNames.length === 0}
              onClick={() => setSaveMode('close')}
              className="h-11 rounded-lg shadow-none"
            >
              {loading && saveMode === 'close' && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              {loading && saveMode === 'close' ? 'Menyimpan...' : 'Simpan transaksi'}
            </Button>
          </div>
        </div>
      </form>
    </FormDialog>
  )
}
