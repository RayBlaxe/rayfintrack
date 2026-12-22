'use client'

import { useState, useRef, useEffect, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { CheckCircle2, Loader2, Pencil, X } from 'lucide-react'
import { TransactionDraft } from '@/types'
import { formatRupiah } from '@/lib/formatters'
import { insertClientTransaction } from '@/lib/queries'
import { triggerRefresh } from '@/lib/realtimeEvents'
import { isCategoryAllowedForFlow, defaultCategoryForFlow } from '@/lib/categoryBuckets'
import { cn } from '@/lib/utils'
import { useCategories } from '@/hooks/useCategories'
import { useAccounts } from '@/hooks/useAccounts'
import { Button } from '@/components/ui/button'
import { FIELD_CLASS, FormError } from '@/components/shared/FormDialog'
import { AMOUNT_STYLE, FLOW_LABELS, accountLabel } from '@/components/transactions/transactionDisplay'
import { TransactionFormFields } from '@/components/transactions/TransactionFormFields'
import {
  clearEditedErrors,
  focusFirstInvalid,
  toTransactionPayload,
  validateTransactionForm,
  type TransactionFormErrors,
  type TransactionFormValues,
} from '@/components/transactions/transactionForm'

function getTodayWib(): string {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' })
}

interface Props {
  draft: TransactionDraft
  onSaved: (savedDraft?: TransactionDraft) => void
  saved?: boolean
  label?: string
  onDiscard?: () => void
}

function valuesFrom(draft: TransactionDraft): TransactionFormValues {
  return {
    flowType: draft.flow_type || 'EXPENSE',
    amount: String(Number(draft.amount) || ''),
    category: draft.category || '',
    subcategory: draft.subcategory || '',
    sourceAccount: draft.source_account || '',
    destinationAccount: draft.destination_account || '',
    transactionDate: draft.transaction_date || getTodayWib(),
    merchantName: draft.merchant_name || '',
    description: draft.description || draft.merchant_name || draft.category || '',
  }
}

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 truncate text-right font-medium text-foreground">{children}</dd>
    </div>
  )
}

export function TransactionDraftCard({ draft, onSaved, saved: initialSaved, label, onDiscard }: Props) {
  const { categories, emojiMap, loading: categoriesLoading } = useCategories()
  const { accounts } = useAccounts()
  const accountNames = accounts.map((a) => a.account_name as string)
  const [values, setValues] = useState<TransactionFormValues>(() => valuesFrom(draft))
  const [errors, setErrors] = useState<TransactionFormErrors>({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(initialSaved ?? false)
  const [isEditing, setIsEditing] = useState(false)
  const fieldsRef = useRef<HTMLDivElement>(null)
  const savingRef = useRef(false)
  const savedRef = useRef(Boolean(initialSaved))

  const { flowType, category, sourceAccount, destinationAccount, transactionDate } = values
  const editing = isEditing && !saved

  useEffect(() => {
    if (initialSaved) {
      setSaved(true)
      savedRef.current = true
    }
  }, [initialSaved])

  // The AI draft may reference an account the user does not own: repoint it to a
  // real wallet so the saved transaction always moves a balance.
  useEffect(() => {
    if (accountNames.length === 0) return
    if (!accountNames.includes(sourceAccount)) {
      setValues((prev) => ({ ...prev, sourceAccount: accountNames[0] }))
    }
  }, [accountNames, sourceAccount])

  // Keep the category valid for the flow type. Waits for custom categories, which
  // would otherwise look unknown and be replaced.
  const isCategoryValid = categories.some(
    (c) => !c.parent_category && c.name === category && isCategoryAllowedForFlow(c.name, flowType)
  )
  useEffect(() => {
    if (categoriesLoading || isCategoryValid) return
    setValues((prev) => ({ ...prev, category: defaultCategoryForFlow(prev.flowType) }))
  }, [categoriesLoading, isCategoryValid])

  const handleChange = (patch: Partial<TransactionFormValues>) => {
    setValues((prev) => {
      const next = { ...prev, ...patch }
      // Switching to a transfer proposes a destination, as long as none is set.
      if (
        patch.flowType === 'TRANSFER_INTERNAL' &&
        (!next.destinationAccount || next.destinationAccount === next.sourceAccount)
      ) {
        next.destinationAccount = accountNames.find((name) => name !== next.sourceAccount) ?? ''
      }
      return next
    })
    setErrors((prev) => clearEditedErrors(prev, patch))
    setFormError('')
  }

  async function handleSave() {
    if (savedRef.current || savingRef.current || saved) {
      return
    }

    const nextErrors = validateTransactionForm(values, accountNames, getTodayWib())
    setErrors(nextErrors)
    setFormError('')
    if (Object.keys(nextErrors).length > 0) {
      // The errors sit next to their fields, so show the fields.
      setIsEditing(true)
      focusFirstInvalid(fieldsRef.current)
      return
    }

    savingRef.current = true
    setSaving(true)
    try {
      const fields = toTransactionPayload(values)
      const payload: TransactionDraft = {
        ...draft,
        ...fields,
        description: fields.description || 'Transaksi',
      }
      await insertClientTransaction(payload)
      triggerRefresh()
      savedRef.current = true
      setSaved(true)
      setIsEditing(false)
      onSaved(payload)
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Gagal menyimpan transaksi')
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  const amountStyle = AMOUNT_STYLE[flowType]

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="mt-2.5 overflow-hidden rounded-xl border border-border bg-card text-card-foreground"
    >
      {/* Header */}
      <div className="flex min-h-12 items-center justify-between gap-2 border-b border-border py-0.5 pl-4 pr-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">
            {saved ? 'Transaksi tercatat' : 'Konfirmasi draft transaksi'}
          </p>
          {label && <p className="text-xs tabular-nums text-muted-foreground">{label}</p>}
        </div>
        {!saved && (
          <div className="flex shrink-0 items-center">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setIsEditing(!isEditing)}
              aria-expanded={isEditing}
              className="h-11 rounded-lg px-3 text-primary"
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
              {isEditing ? 'Selesai' : 'Edit'}
            </Button>
            {onDiscard && (
              <Button
                type="button"
                variant="ghost"
                onClick={onDiscard}
                aria-label="Buang draft"
                className="h-11 w-11 rounded-lg px-0 text-muted-foreground"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Details */}
      <div ref={fieldsRef} className="p-4">
        {editing ? (
          <TransactionFormFields
            values={values}
            errors={errors}
            onChange={handleChange}
            categories={categories}
            walletNames={accountNames}
            today={getTodayWib()}
          />
        ) : (
          <>
            <p className="text-xs text-muted-foreground">{FLOW_LABELS[flowType] ?? flowType}</p>
            <p className={cn('mt-0.5 text-2xl font-semibold tabular-nums', amountStyle?.className)}>
              {amountStyle?.sign}
              {formatRupiah(Number(values.amount) || 0)}
            </p>
            <dl className="mt-3 space-y-2 text-sm">
              <DetailRow label="Keterangan">{values.description || 'Tanpa keterangan'}</DetailRow>
              <DetailRow label="Kategori">
                <span aria-hidden="true">{emojiMap[category] ?? '📦'}</span> {category}
              </DetailRow>
              <DetailRow label={flowType === 'INCOME' ? 'Masuk ke' : 'Sumber akun'}>
                {accountLabel(sourceAccount) || 'Belum dipilih'}
              </DetailRow>
              {flowType === 'TRANSFER_INTERNAL' && (
                <DetailRow label="Akun tujuan">{accountLabel(destinationAccount) || 'Belum dipilih'}</DetailRow>
              )}
              {saved ? (
                <DetailRow label="Tanggal">
                  <span className="tabular-nums">{transactionDate}</span>
                </DetailRow>
              ) : (
                <div className="flex items-center justify-between gap-4">
                  <dt className="shrink-0 text-muted-foreground">Tanggal</dt>
                  <dd>
                    <input
                      type="date"
                      aria-label="Tanggal"
                      max={getTodayWib()}
                      value={transactionDate}
                      onChange={(e) => handleChange({ transactionDate: e.target.value })}
                      className={cn(FIELD_CLASS, 'w-auto tabular-nums')}
                    />
                  </dd>
                </div>
              )}
            </dl>
          </>
        )}
      </div>

      {/* Action */}
      <div className="space-y-3 px-4 pb-4">
        <FormError message={formError} />
        {saved ? (
          <p
            role="status"
            className="flex h-11 items-center justify-center gap-2 rounded-lg bg-income/10 text-sm font-semibold text-income"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Transaksi berhasil dicatat
          </p>
        ) : (
          <Button
            type="button"
            onClick={handleSave}
            // Until categories load, an unknown one can't be told from a custom one
            disabled={saving || categoriesLoading}
            className="h-11 w-full rounded-lg shadow-none"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {saving ? 'Menyimpan...' : 'Simpan ke buku kas'}
          </Button>
        )}
      </div>
    </motion.div>
  )
}
