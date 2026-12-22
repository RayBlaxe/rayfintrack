'use client'

import React, { useState, useEffect, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Loader2, Save, Trash2 } from 'lucide-react'
import { Transaction, AccountName, FlowType } from '@/types'
import { ACCOUNT_LABELS, MAX_TRANSACTION_AMOUNT } from '@/lib/constants'
import { formatAmountInput, extractDigits } from '@/lib/formatters'
import { updateTransaction, deleteTransactionWithSnapshot } from '@/lib/queries'
import { triggerRefresh } from '@/lib/realtimeEvents'
import { showToast } from '@/components/ui/toast'
import { friendlyTransactionError } from '@/lib/errorMessages'
import { defaultCategoryForFlow, isCategoryAllowedForFlow } from '@/lib/categoryBuckets'
import { useCategories } from '@/hooks/useCategories'
import { useAccounts } from '@/hooks/useAccounts'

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
  const { categories, emojiMap } = useCategories()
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

  if (!open || !transaction) return null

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

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-black/60 backdrop-blur-xs"
          onClick={onClose}
        />

        {/* Modal Dialog */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 16 }}
          className="relative w-full max-w-lg bg-white dark:bg-[#111827] rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden z-10 flex flex-col max-h-[90vh]"
        >
          {/* Header */}
          <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between shrink-0">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Edit Transaksi</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Ubah nominal, kategori, tanggal, atau rekening
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSave} className="flex flex-col min-h-0 flex-1">
            <div className="p-6 space-y-4 overflow-y-auto flex-1">
              {/* Flow Type Selector */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Tipe Aliran Dana</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['EXPENSE', 'INCOME', 'TRANSFER_INTERNAL'] as FlowType[]).map(type => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => handleFlowTypeChange(type)}
                      className={`py-2 px-3 rounded-xl text-xs font-bold transition-all border ${
                        flowType === type
                          ? type === 'EXPENSE'
                            ? 'bg-rose-500/10 border-rose-500 text-rose-600 dark:text-rose-400'
                            : type === 'INCOME'
                            ? 'bg-emerald-500/10 border-emerald-500 text-emerald-600 dark:text-emerald-400'
                            : 'bg-indigo-500/10 border-indigo-500 text-indigo-600 dark:text-indigo-400'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {type === 'EXPENSE' ? 'Pengeluaran' : type === 'INCOME' ? 'Pemasukan' : 'Transfer'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Amount */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Nominal (Rp)</label>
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
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 tabular-nums text-base font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Deskripsi Transaksi (Opsional)</label>
                <input
                  type="text"
                  value={description}
                  onChange={e => {
                    setDescription(e.target.value)
                    clearError()
                  }}
                  placeholder="Makan siang bersama tim..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              {/* Merchant */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Merchant / Toko (Opsional)</label>
                <input
                  type="text"
                  value={merchantName}
                  onChange={e => {
                    setMerchantName(e.target.value)
                    clearError()
                  }}
                  placeholder="Kopi Kenangan, Tokopedia..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              {/* Category & Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Kategori</label>
                  <select
                    value={category}
                    onChange={e => {
                      setCategory(e.target.value)
                      setSubcategory('')
                      clearError()
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:border-emerald-500"
                  >
                    {displayedCategories.map(c => (
                      <option key={c.name} value={c.name}>
                        {c.emoji} {c.name} {c.is_custom ? '(Kustom)' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Tanggal</label>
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
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm tabular-nums focus:outline-none focus:border-emerald-500"
                  />
                  {transactionDate > todayStr && (
                    <p className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold">
                      Tanggal tidak boleh di masa depan.
                    </p>
                  )}
                </div>
              </div>

              {/* Subcategory */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Subkategori (Opsional)
                </label>
                {availableSubcategories.length > 0 ? (
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={subcategory}
                      onChange={e => setSubcategory(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs focus:outline-none focus:border-emerald-500"
                    >
                      <option value="">Pilih Subkategori</option>
                      {availableSubcategories.map(s => (
                        <option key={s.name} value={s.name}>{s.emoji} {s.name}</option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={subcategory}
                      onChange={e => setSubcategory(e.target.value)}
                      placeholder="Atau ketik sendiri..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                ) : (
                  <input
                    type="text"
                    value={subcategory}
                    onChange={e => setSubcategory(e.target.value)}
                    placeholder="Contoh: Bensin, Ganti Oli, dll"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                )}
              </div>

              {/* Source Account & Destination Account */}
              {accountNames.length === 0 && (
                <p className="text-xs font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 p-2.5 rounded-xl">
                  Belum ada rekening di dompet kamu. Tambahkan dompet dulu di halaman Dompet sebelum menyimpan perubahan.
                </p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Sumber Akun</label>
                  <select
                    value={sourceAccount}
                    onChange={e => {
                      setSourceAccount(e.target.value as AccountName)
                      clearError()
                    }}
                    disabled={accountNames.length === 0 && !sourceAccount}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:border-emerald-500 disabled:opacity-60"
                  >
                    {!sourceAccount && <option value="">Pilih Rekening</option>}
                    {sourceOptions.map(acc => (
                      <option key={acc} value={acc}>
                        {ACCOUNT_LABELS[acc] ?? acc}
                        {!accountNames.includes(acc) ? ' (tidak ada di dompet)' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {flowType === 'TRANSFER_INTERNAL' && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Tujuan Akun</label>
                    <select
                      value={destinationAccount}
                      onChange={e => {
                        setDestinationAccount(e.target.value as AccountName)
                        clearError()
                      }}
                      disabled={destinationOptions.length === 0 && !destinationAccount}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:border-emerald-500 disabled:opacity-60"
                    >
                      <option value="">
                        {accountNames.length < 2 ? 'Butuh minimal 2 rekening' : 'Pilih Akun Tujuan'}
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
                  </div>
                )}
              </div>
            </div>

            {/* Sticky footer */}
            <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-[#111827] shrink-0 space-y-3">
              {error && (
                <p
                  role="alert"
                  className="text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 p-2.5 rounded-xl border border-rose-200 dark:border-rose-900/50"
                >
                  {error}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                {confirmDelete ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">Hapus transaksi ini?</span>
                    <button
                      type="button"
                      disabled={deleting || loading}
                      onClick={handleDelete}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition-all disabled:opacity-50"
                    >
                      {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                      <span>Ya, Hapus</span>
                    </button>
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => setConfirmDelete(false)}
                      className="px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      Tidak
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={loading || deleting}
                    onClick={() => setConfirmDelete(true)}
                    className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>Hapus Transaksi</span>
                  </button>
                )}

                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    disabled={loading || deleting}
                    onClick={onClose}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={loading || deleting}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition-all disabled:opacity-50"
                  >
                    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    <span>Simpan Perubahan</span>
                  </button>
                </div>
              </div>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  )
}
