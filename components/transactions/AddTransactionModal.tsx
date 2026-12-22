'use client'

import React, { useState, useEffect, useMemo, useRef } from 'react'
import { Loader2 } from 'lucide-react'
import Link from 'next/link'
import { AccountName, FlowType } from '@/types'
import { ACCOUNT_LABELS, ACCOUNT_LOGOS, MAX_TRANSACTION_AMOUNT } from '@/lib/constants'
import { formatRupiah, formatAmountInput, extractDigits } from '@/lib/formatters'
import { insertClientTransaction } from '@/lib/queries'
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
import { useUserSettings } from '@/hooks/useUserSettings'
import { useAuth } from '@/context/AuthContext'
import { readLocalLastAccount, writeLocalLastAccount } from '@/lib/userSettings'
import { cn } from '@/lib/utils'

interface Props {
  open: boolean
  onClose: () => void
  onSaved?: () => void
  defaultFlowType?: FlowType
}

function getTodayDateString(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

// Popular categories offered as one-tap chips above the full category select.
const QUICK_CATEGORY_NAMES: Record<FlowType, string[]> = {
  EXPENSE: ['Makanan & Minuman', 'Transportasi', 'Belanja', 'Tagihan & Utilitas', 'Hiburan', 'Kesehatan'],
  INCOME: ['Gaji', 'Freelance', 'Bisnis', 'Pemasukan', 'Lainnya'],
  TRANSFER_INTERNAL: ['Transfer Internal', 'Transfer'],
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
  const accountTouchedRef = useRef(false)

  // Real wallets belonging to the signed-in user (source of truth)
  const accountNames = useMemo(
    () => accounts.map((a) => a.account_name as AccountName),
    [accounts]
  )

  const [flowType, setFlowType] = useState<FlowType>(defaultFlowType)
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [merchantName, setMerchantName] = useState('')
  const [category, setCategory] = useState('Makanan & Minuman')
  const [subcategory, setSubcategory] = useState('')
  const [sourceAccount, setSourceAccount] = useState<AccountName | ''>('')
  const [destinationAccount, setDestinationAccount] = useState<AccountName | ''>('')
  const [transactionDate, setTransactionDate] = useState(getTodayDateString())
  const [loading, setLoading] = useState(false)
  const [saveMode, setSaveMode] = useState<'close' | 'again'>('close')
  const [error, setError] = useState('')

  const clearError = () => {
    if (error) setError('')
  }

  // Top-level categories
  const topCategories = useMemo(
    () => categories.filter((c) => !c.parent_category),
    [categories]
  )

  // Categories allowed for the selected flow type (income categories never show
  // up in Expense mode and vice versa).
  const displayedCategories = useMemo(() => {
    const allowed = topCategories.filter((c) => isCategoryAllowedForFlow(c.name, flowType))
    if (category && !allowed.some((c) => c.name === category)) {
      const current = topCategories.find((c) => c.name === category)
      if (current) return [...allowed, current]
    }
    return allowed
  }, [topCategories, flowType, category])

  // Subcategories belonging to currently selected category
  const availableSubcategories = useMemo(
    () => categories.filter((c) => c.parent_category === category),
    [categories, category]
  )

  // One-tap popular categories for the active flow type
  const quickCategories = useMemo(() => {
    const names = QUICK_CATEGORY_NAMES[flowType] || []
    return names
      .map((name) => topCategories.find((c) => c.name === name))
      .filter((c): c is (typeof topCategories)[number] => Boolean(c))
  }, [topCategories, flowType])

  // Reset form when modal opens
  useEffect(() => {
    if (open) {
      const initialFlow = defaultFlowType || 'EXPENSE'
      setFlowType(initialFlow)
      setAmount('')
      setDescription('')
      setMerchantName('')
      setSubcategory('')
      accountTouchedRef.current = false
      let remembered: AccountName | '' = ''
      const cloudAccount = userSettings.last_used_account as AccountName | null
      if (cloudAccount && accountNames.includes(cloudAccount)) {
        remembered = cloudAccount
      } else {
        const stored = readLocalLastAccount(user?.id) as AccountName | null
        if (stored && accountNames.includes(stored)) remembered = stored
      }
      setSourceAccount(remembered || accountNames[0] || '')
      setDestinationAccount('')
      setTransactionDate(getTodayDateString())
      setError('')
      setCategory(defaultCategoryForFlow(initialFlow))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultFlowType])

  // Keep the selected category consistent with the current flow type once the
  // async category list finishes loading (or the flow type changes).
  useEffect(() => {
    if (!open || topCategories.length === 0) return
    if (!isCategoryAllowedForFlow(category, flowType)) {
      setCategory(defaultCategoryForFlow(flowType))
      setSubcategory('')
    }
  }, [open, flowType, category, topCategories])

  // Keep source account in sync with the user's actual wallets (handles async load
  // and wallets deleted while the modal was closed).
  useEffect(() => {
    if (!open || accountNames.length === 0) return
    if (!sourceAccount || !accountNames.includes(sourceAccount as AccountName)) {
      let remembered: AccountName | '' = ''
      const cloudAccount = userSettings.last_used_account as AccountName | null
      if (cloudAccount && accountNames.includes(cloudAccount)) {
        remembered = cloudAccount
      } else {
        const stored = readLocalLastAccount(user?.id) as AccountName | null
        if (stored && accountNames.includes(stored)) remembered = stored
      }
      setSourceAccount(remembered || accountNames[0])
    }
  }, [open, accountNames, sourceAccount, userSettings.last_used_account, user?.id])

  // Adopt the cloud-remembered wallet when it arrives after the modal opened
  // (unless the user has already picked a wallet manually in this session).
  useEffect(() => {
    if (!open || accountTouchedRef.current) return
    const cloudAccount = userSettings.last_used_account as AccountName | null
    if (!cloudAccount || !accountNames.includes(cloudAccount)) return
    if (sourceAccount !== cloudAccount) {
      setSourceAccount(cloudAccount)
    }
  }, [open, accountNames, sourceAccount, userSettings.last_used_account])

  // Transfer destination must be another wallet that actually exists.
  useEffect(() => {
    if (!open || flowType !== 'TRANSFER_INTERNAL' || accountNames.length === 0) return
    const candidates = accountNames.filter((n) => n !== sourceAccount)
    if (candidates.length === 0) return
    if (
      !destinationAccount ||
      destinationAccount === sourceAccount ||
      !accountNames.includes(destinationAccount as AccountName)
    ) {
      setDestinationAccount(candidates[0])
    }
  }, [open, flowType, accountNames, sourceAccount, destinationAccount])

  // Handle flow type switch
  const handleFlowTypeChange = (newFlow: FlowType) => {
    setFlowType(newFlow)
    clearError()

    if (!isCategoryAllowedForFlow(category, newFlow)) {
      setCategory(defaultCategoryForFlow(newFlow))
      setSubcategory('')
    }

    if (newFlow === 'TRANSFER_INTERNAL') {
      const candidates = accountNames.filter((acc) => acc !== sourceAccount)
      if (
        !destinationAccount ||
        destinationAccount === sourceAccount ||
        !accountNames.includes(destinationAccount as AccountName)
      ) {
        setDestinationAccount(candidates[0] || '')
      }
    }
  }

  // Quick amount addition
  const handleQuickAdd = (value: number) => {
    const current = Number(amount) || 0
    setAmount(String(Math.min(current + value, MAX_TRANSACTION_AMOUNT)))
    clearError()
  }

  // Description is optional — fall back to merchant, then category name
  const finalDescription = description.trim() || merchantName.trim() || category

  async function handleSave(e?: React.FormEvent, mode: 'close' | 'again' = 'close') {
    e?.preventDefault()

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
      await insertClientTransaction({
        flow_type: flowType,
        amount: numAmount,
        category,
        subcategory: subcategory.trim() || null,
        source_account: sourceAccount as AccountName,
        destination_account:
          flowType === 'TRANSFER_INTERNAL' && destinationAccount
            ? destinationAccount
            : null,
        transaction_date: transactionDate,
        merchant_name: merchantName.trim() || null,
        description: finalDescription,
        raw_prompt: '[Manual Entry]',
      })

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
        // Keep wallet, flow, category & date for rapid multi-entry.
        setAmount('')
        setDescription('')
        setMerchantName('')
        setSubcategory('')
        setTransactionDate(getTodayDateString())
        setError('')
        setSaveMode('close')
      } else {
        onClose()
      }
    } catch (err: any) {
      setError(friendlyTransactionError(err, 'Gagal menyimpan transaksi'))
    } finally {
      setLoading(false)
    }
  }

  const numAmount = Number(amount)
  const todayStr = getTodayDateString()

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      busy={loading}
      title="Catat transaksi"
      description="Pengeluaran, pemasukan, atau transfer antar rekening"
      className={FIXED_FOOTER_DIALOG}
    >
      <form onSubmit={handleSave} className="-mx-6 flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 pb-5 pt-1">
          <FlowTypePicker value={flowType} onChange={handleFlowTypeChange} />

          <div>
            <FormField
              label="Nominal (Rp)"
              hint={!isNaN(numAmount) && numAmount > 0 ? formatRupiah(numAmount) : undefined}
            >
              <input
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={formatAmountInput(amount)}
                onChange={(e) => {
                  setAmount(extractDigits(e.target.value).slice(0, 13))
                  clearError()
                }}
                placeholder="50.000"
                className={cn(FIELD_CLASS, 'font-semibold tabular-nums')}
              />
            </FormField>
            <div className="mt-2 grid grid-cols-3 gap-1.5 sm:grid-cols-6">
              {[10000, 25000, 50000, 100000, 250000, 500000].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => handleQuickAdd(v)}
                  aria-label={`Tambah ${formatRupiah(v)}`}
                  className="h-9 rounded-lg border border-border text-xs font-medium tabular-nums text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
                >
                  +{v / 1000}rb
                </button>
              ))}
            </div>
          </div>

          <FormField
            label="Deskripsi (opsional)"
            hint="Jika kosong, nama merchant atau kategori dipakai otomatis."
          >
            <input
              type="text"
              value={description}
              onChange={(e) => {
                setDescription(e.target.value)
                clearError()
              }}
              placeholder={
                flowType === 'TRANSFER_INTERNAL'
                  ? 'Top up saldo, transfer antar rekening...'
                  : flowType === 'INCOME'
                  ? 'Gaji bulanan, bonus project, cashback...'
                  : 'Makan siang, bensin, belanja bulanan...'
              }
              className={FIELD_CLASS}
            />
          </FormField>

          <FormField label="Merchant / toko / pihak terkait (opsional)">
            <input
              type="text"
              value={merchantName}
              onChange={(e) => {
                setMerchantName(e.target.value)
                clearError()
              }}
              placeholder="Indomaret, Tokopedia, Kopi Kenangan, Rekan..."
              className={FIELD_CLASS}
            />
          </FormField>

          {quickCategories.length > 0 && (
            <fieldset>
              <legend className="mb-1.5 text-sm font-medium text-foreground">Kategori cepat</legend>
              <div className="flex flex-wrap gap-1.5">
                {quickCategories.map((c) => {
                  const active = category === c.name
                  return (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => {
                        setCategory(c.name)
                        setSubcategory('')
                        clearError()
                      }}
                      aria-pressed={active}
                      className={cn(
                        'h-9 rounded-lg border px-2.5 text-xs font-medium transition-colors',
                        active
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border text-muted-foreground hover:bg-surface-2 hover:text-foreground'
                      )}
                    >
                      {c.emoji} {c.name}
                    </button>
                  )
                })}
              </div>
            </fieldset>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Kategori">
              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value)
                  setSubcategory('')
                  clearError()
                }}
                className={FIELD_CLASS}
              >
                {displayedCategories.map((c) => (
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
                onChange={(e) => {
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
                  onChange={(e) => setSubcategory(e.target.value)}
                  className={FIELD_CLASS}
                >
                  <option value="">Pilih subkategori</option>
                  {availableSubcategories.map((s) => (
                    <option key={s.name} value={s.name}>
                      {s.emoji} {s.name}
                    </option>
                  ))}
                </select>
              </FormField>
              <input
                type="text"
                aria-label="Subkategori kustom"
                value={subcategory}
                onChange={(e) => setSubcategory(e.target.value)}
                placeholder="Atau ketik kustom..."
                className={FIELD_CLASS}
              />
            </div>
          ) : (
            <FormField label="Subkategori (opsional)">
              <input
                type="text"
                value={subcategory}
                onChange={(e) => setSubcategory(e.target.value)}
                placeholder="Contoh: Servis Kendaraan, Ganti Oli, Snack, dll"
                className={FIELD_CLASS}
              />
            </FormField>
          )}

          {accountNames.length === 0 && (
            <div className="space-y-1 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm text-foreground">
              <p className="font-semibold">Belum ada rekening di dompet kamu.</p>
              <p>
                Tambahkan rekening atau dompet dulu di halaman{' '}
                <Link href="/wallets" onClick={onClose} className="font-semibold underline underline-offset-2">
                  Dompet
                </Link>{' '}
                supaya transaksi tercatat ke saldo yang benar.
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label={flowType === 'INCOME' ? 'Masuk ke rekening' : 'Sumber rekening'}>
              <select
                value={sourceAccount}
                onChange={(e) => {
                  const newSource = e.target.value as AccountName
                  accountTouchedRef.current = true
                  setSourceAccount(newSource)
                  clearError()
                  if (destinationAccount === newSource) {
                    setDestinationAccount(accountNames.find((acc) => acc !== newSource) || '')
                  }
                }}
                disabled={accountNames.length === 0}
                className={FIELD_CLASS}
              >
                {accountNames.length === 0 && <option value="">Belum ada rekening</option>}
                {accountNames.map((acc) => (
                  <option key={acc} value={acc}>
                    {ACCOUNT_LOGOS[acc] || '💳'} {ACCOUNT_LABELS[acc] ?? acc}
                  </option>
                ))}
              </select>
            </FormField>

            {flowType === 'TRANSFER_INTERNAL' && (
              <FormField label="Tujuan rekening">
                <select
                  value={destinationAccount}
                  onChange={(e) => {
                    setDestinationAccount(e.target.value as AccountName)
                    clearError()
                  }}
                  disabled={accountNames.filter((acc) => acc !== sourceAccount).length === 0}
                  className={FIELD_CLASS}
                >
                  <option value="">
                    {accountNames.length < 2 ? 'Butuh minimal 2 rekening' : 'Pilih akun tujuan'}
                  </option>
                  {accountNames.filter((acc) => acc !== sourceAccount).map((acc) => (
                    <option key={acc} value={acc}>
                      {ACCOUNT_LOGOS[acc] || '💳'} {ACCOUNT_LABELS[acc] ?? acc}
                    </option>
                  ))}
                </select>
              </FormField>
            )}
          </div>
        </div>

        <div className="shrink-0 space-y-3 border-t border-border px-6 pt-4">
          <FormError message={error} />
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={loading || accountNames.length === 0}
              onClick={() => {
                setSaveMode('again')
                void handleSave(undefined, 'again')
              }}
              className="h-11 shadow-none"
            >
              {loading && saveMode === 'again' ? 'Menyimpan...' : 'Simpan & tambah lagi'}
            </Button>
            <Button
              type="submit"
              disabled={loading || accountNames.length === 0}
              onClick={() => setSaveMode('close')}
              className="h-11 shadow-none"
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
