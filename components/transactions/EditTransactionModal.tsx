'use client'

import React, { useState, useEffect, useMemo } from 'react'
import { Loader2, Trash2 } from 'lucide-react'
import { Transaction, AccountName, FlowType } from '@/types'
import { ACCOUNT_LABELS, MAX_TRANSACTION_AMOUNT } from '@/lib/constants'
import { formatAmountInput, extractDigits } from '@/lib/formatters'
import { updateTransaction, deleteTransactionWithSnapshot } from '@/lib/queries'
import { triggerRefresh } from '@/lib/realtimeEvents'
import { showToast } from '@/components/ui/toast'
import { Button } from '@/components/ui/button'
import {
  FIELD_CLASS,
  FIXED_FOOTER_DIALOG,
  FormDialog,
  FormError,
  FormField,
} from '@/components/shared/FormDialog'
import { FlowTypePicker } from '@/components/transactions/FlowTypePicker'
import { friendlyTransactionError } from '@/lib/errorMessages'
import { defaultCategoryForFlow, isCategoryAllowedForFlow } from '@/lib/categoryBuckets'
import { useCategories } from '@/hooks/useCategories'
import { useAccounts } from '@/hooks/useAccounts'
import { cn } from '@/lib/utils'

interface Props {
  transaction: Transaction | null
  open: boolean
  onClose: () => void
  onSaved: () => void
}

function getTodayDateString(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function EditTransactionModal({ transaction, open, onClose, onSaved }: Props) {
  const { categories } = useCategories()
  const { accounts } = useAccounts()
  const accountNames = accounts.map((a) => a.account_name as AccountName)

  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [category, setCategory] = useState('Makanan & Minuman')
  const [subcategory, setSubcategory] = useState('')
  const [sourceAccount, setSourceAccount] = useState<AccountName | ''>('')
  const [destinationAccount, setDestinationAccount] = useState<AccountName | ''>('')
  const [flowType, setFlowType] = useState<FlowType>('EXPENSE')
  const [transactionDate, setTransactionDate] = useState('')
  const [merchantName, setMerchantName] = useState('')
  const [loading, setLoading] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState('')

  const clearError = () => {
    if (error) setError('')
  }

  useEffect(() => {
    if (transaction) {
      setDescription(transaction.description || '')
      setAmount(String(transaction.amount || 0))
      setCategory(transaction.category || 'Makanan & Minuman')
      setSubcategory(transaction.subcategory || '')
      setSourceAccount(transaction.source_account || '')
      setDestinationAccount(transaction.destination_account || '')
      setFlowType(transaction.flow_type || 'EXPENSE')
      setTransactionDate(
        transaction.transaction_date ? transaction.transaction_date.slice(0, 10) : getTodayDateString()
      )
      setMerchantName(transaction.merchant_name || '')
      setConfirmDelete(false)
      setError('')
    }
  }, [transaction, open])

  const topCategories = useMemo(
    () => categories.filter((c) => !c.parent_category),
    [categories]
  )

  // Categories allowed for the selected flow type. The transaction's current
  // category is kept in the list so legacy rows can still be displayed/edited.
  const displayedCategories = useMemo(() => {
    const allowed = topCategories.filter((c) => isCategoryAllowedForFlow(c.name, flowType))
    if (category && !allowed.some((c) => c.name === category)) {
      const current = topCategories.find((c) => c.name === category)
      if (current) return [...allowed, current]
    }
    return allowed
  }, [topCategories, flowType, category])

  if (!transaction) return null

  // Find subcategories belonging to current category
  const availableSubcategories = categories.filter((c) => c.parent_category === category)

  // Real wallets + the transaction's current account (shown with a warning if the
  // wallet no longer exists, so legacy/orphan rows stay visible but must be fixed).
  const sourceOptions: AccountName[] =
    transaction.source_account && !accountNames.includes(transaction.source_account)
      ? [transaction.source_account, ...accountNames]
      : accountNames
  const destinationOptions: AccountName[] = accountNames.filter(acc => acc !== sourceAccount)

  const handleFlowTypeChange = (type: FlowType) => {
    setFlowType(type)
    clearError()
    if (!isCategoryAllowedForFlow(category, type)) {
      setCategory(defaultCategoryForFlow(type))
      setSubcategory('')
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    const numAmount = Number(amount)
    if (isNaN(numAmount) || numAmount <= 0) {
      setError('Nominal harus berupa angka lebih dari 0')
      return
    }

    if (numAmount > MAX_TRANSACTION_AMOUNT) {
      setError('Nominal terlalu besar. Maksimal Rp 9.999.999.999.999.')
      return
    }

    if (accountNames.length === 0) {
      setError('Belum ada rekening di dompet kamu. Tambahkan dompet dulu di halaman Dompet.')
      return
    }

    if (!sourceAccount || !accountNames.includes(sourceAccount as AccountName)) {
      setError('Rekening sumber tidak valid. Pilih salah satu dompet kamu.')
      return
    }

    if (flowType === 'TRANSFER_INTERNAL') {
      if (!destinationAccount) {
        setError('Akun tujuan transfer wajib dipilih')
        return
      }
      if (destinationAccount === sourceAccount) {
        setError('Akun sumber dan akun tujuan transfer tidak boleh sama')
        return
      }
      if (!accountNames.includes(destinationAccount as AccountName)) {
        setError('Rekening tujuan tidak valid. Pilih salah satu dompet kamu.')
        return
      }
    }

    setLoading(true)
    setError('')
    try {
      await updateTransaction(transaction!.id, {
        description: description.trim() || merchantName.trim() || category,
        amount: numAmount,
        category,
        subcategory: subcategory.trim() || null,
        source_account: sourceAccount as AccountName,
        destination_account: flowType === 'TRANSFER_INTERNAL' && destinationAccount ? destinationAccount : null,
        flow_type: flowType,
        transaction_date: transactionDate,
        merchant_name: merchantName.trim() || null,
      })
      triggerRefresh()
      onSaved()
      showToast('Perubahan transaksi disimpan')
      onClose()
    } catch (err: any) {
      setError(friendlyTransactionError(err, 'Gagal memperbarui transaksi'))
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete() {
    if (!transaction) return
    setDeleting(true)
    setError('')
    try {
      await deleteTransactionWithSnapshot(transaction.id)
      triggerRefresh()
      onSaved()
      showToast('Transaksi dihapus')
      onClose()
    } catch (err: any) {
      setError(friendlyTransactionError(err, 'Gagal menghapus transaksi'))
    } finally {
      setDeleting(false)
    }
  }

  const todayStr = getTodayDateString()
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
      <form onSubmit={handleSave} className="-mx-6 flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 pb-5 pt-1">
          <FlowTypePicker value={flowType} onChange={handleFlowTypeChange} />

          <FormField label="Nominal (Rp)">
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={formatAmountInput(amount)}
              onChange={e => {
                setAmount(extractDigits(e.target.value).slice(0, 13))
                clearError()
              }}
              placeholder="50.000"
              className={cn(FIELD_CLASS, 'font-semibold tabular-nums')}
            />
          </FormField>

          <FormField label="Deskripsi (opsional)">
            <input
              type="text"
              value={description}
              onChange={e => {
                setDescription(e.target.value)
                clearError()
              }}
              placeholder="Makan siang bersama tim..."
              className={FIELD_CLASS}
            />
          </FormField>

          <FormField label="Merchant / toko (opsional)">
            <input
              type="text"
              value={merchantName}
              onChange={e => {
                setMerchantName(e.target.value)
                clearError()
              }}
              placeholder="Kopi Kenangan, Tokopedia..."
              className={FIELD_CLASS}
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Kategori">
              <select
                value={category}
                onChange={e => {
                  setCategory(e.target.value)
                  setSubcategory('')
                  clearError()
                }}
                className={FIELD_CLASS}
              >
                {displayedCategories.map(c => (
                  <option key={c.name} value={c.name}>
                    {c.emoji} {c.name} {c.is_custom ? '(Kustom)' : ''}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField
              label="Tanggal"
              hint={
                transactionDate > todayStr ? (
                  <span className="text-expense">Tanggal tidak boleh di masa depan.</span>
                ) : undefined
              }
            >
              <input
                type="date"
                required
                max={todayStr}
                value={transactionDate}
                onChange={e => {
                  e.currentTarget.setCustomValidity('')
                  setTransactionDate(e.target.value)
                  clearError()
                }}
                onInvalid={(e) => {
                  const el = e.currentTarget
                  if (el.validity.rangeOverflow) {
                    el.setCustomValidity('Tanggal tidak boleh di masa depan.')
                  } else if (el.validity.valueMissing) {
                    el.setCustomValidity('Tanggal wajib diisi.')
                  } else {
                    el.setCustomValidity('')
                  }
                }}
                className={cn(FIELD_CLASS, 'tabular-nums')}
              />
            </FormField>
          </div>

          {availableSubcategories.length > 0 ? (
            <div className="grid grid-cols-2 items-end gap-2">
              <FormField label="Subkategori (opsional)">
                <select
                  value={subcategory}
                  onChange={e => setSubcategory(e.target.value)}
                  className={FIELD_CLASS}
                >
                  <option value="">Pilih subkategori</option>
                  {availableSubcategories.map(s => (
                    <option key={s.name} value={s.name}>{s.emoji} {s.name}</option>
                  ))}
                </select>
              </FormField>
              <input
                type="text"
                aria-label="Subkategori kustom"
                value={subcategory}
                onChange={e => setSubcategory(e.target.value)}
                placeholder="Atau ketik sendiri..."
                className={FIELD_CLASS}
              />
            </div>
          ) : (
            <FormField label="Subkategori (opsional)">
              <input
                type="text"
                value={subcategory}
                onChange={e => setSubcategory(e.target.value)}
                placeholder="Contoh: Bensin, Ganti Oli, dll"
                className={FIELD_CLASS}
              />
            </FormField>
          )}

          {accountNames.length === 0 && (
            <p className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm text-foreground">
              Belum ada rekening di dompet kamu. Tambahkan dompet dulu di halaman Dompet sebelum menyimpan perubahan.
            </p>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label={flowType === 'INCOME' ? 'Masuk ke rekening' : 'Sumber rekening'}>
              <select
                value={sourceAccount}
                onChange={e => {
                  setSourceAccount(e.target.value as AccountName)
                  clearError()
                }}
                disabled={accountNames.length === 0 && !sourceAccount}
                className={FIELD_CLASS}
              >
                {!sourceAccount && <option value="">Pilih rekening</option>}
                {sourceOptions.map(acc => (
                  <option key={acc} value={acc}>
                    {ACCOUNT_LABELS[acc] ?? acc}
                    {!accountNames.includes(acc) ? ' (tidak ada di dompet)' : ''}
                  </option>
                ))}
              </select>
            </FormField>

            {flowType === 'TRANSFER_INTERNAL' && (
              <FormField label="Tujuan rekening">
                <select
                  value={destinationAccount}
                  onChange={e => {
                    setDestinationAccount(e.target.value as AccountName)
                    clearError()
                  }}
                  disabled={destinationOptions.length === 0 && !destinationAccount}
                  className={FIELD_CLASS}
                >
                  <option value="">
                    {accountNames.length < 2 ? 'Butuh minimal 2 rekening' : 'Pilih akun tujuan'}
                  </option>
                  {destinationOptions.map(acc => (
                    <option key={acc} value={acc}>
                      {ACCOUNT_LABELS[acc] ?? acc}
                    </option>
                  ))}
                  {destinationAccount &&
                    destinationAccount !== sourceAccount &&
                    !destinationOptions.includes(destinationAccount as AccountName) && (
                      <option value={destinationAccount}>
                        {ACCOUNT_LABELS[destinationAccount] ?? destinationAccount} (tidak ada di dompet)
                      </option>
                    )}
                </select>
              </FormField>
            )}
          </div>
        </div>

        <div className="shrink-0 space-y-3 border-t border-border px-6 pt-4">
          <FormError message={error} />
          {confirmDelete ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium text-foreground">Hapus transaksi ini?</p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  disabled={deleting}
                  onClick={() => setConfirmDelete(false)}
                  className="h-11"
                >
                  Tidak
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={busy}
                  onClick={handleDelete}
                  className="h-11 bg-expense/10 text-expense hover:bg-expense/20 hover:text-expense"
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
                className="h-11 text-expense hover:bg-expense/10 hover:text-expense"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Hapus
              </Button>
              <Button type="submit" disabled={busy} className="h-11 flex-1 shadow-none">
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
