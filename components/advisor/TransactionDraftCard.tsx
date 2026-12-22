'use client'

import { useState, useRef, useEffect } from 'react'
import { motion } from 'framer-motion'
import { CheckCircle2, Loader2, X, Pencil } from 'lucide-react'
import { TransactionDraft, AccountName, FlowType } from '@/types'
import { ACCOUNT_LABELS, CATEGORY_EMOJI, MAX_TRANSACTION_AMOUNT } from '@/lib/constants'
import { formatRupiah } from '@/lib/formatters'
import { insertClientTransaction } from '@/lib/queries'
import { triggerRefresh } from '@/lib/realtimeEvents'
import { isCategoryAllowedForFlow, defaultCategoryForFlow } from '@/lib/categoryBuckets'
import { useCategories } from '@/hooks/useCategories'
import { useAccounts } from '@/hooks/useAccounts'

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

export function TransactionDraftCard({ draft, onSaved, saved: initialSaved, label, onDiscard }: Props) {
  const { categories, emojiMap } = useCategories()
  const { accounts } = useAccounts()
  const accountNames = accounts.map((a) => a.account_name as AccountName)
  const [currentDraft, setCurrentDraft] = useState<TransactionDraft>(() => ({
    ...draft,
    amount: Number(draft.amount) || 0,
    description: draft.description || draft.merchant_name || draft.category || '',
    flow_type: draft.flow_type || 'EXPENSE',
    transaction_date: draft.transaction_date || getTodayWib(),
  }))
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(initialSaved ?? false)
  const [error, setError] = useState('')
  const [isEditing, setIsEditing] = useState(false)
  const savingRef = useRef(false)
  const savedRef = useRef(Boolean(initialSaved))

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
    if (!currentDraft.source_account || !accountNames.includes(currentDraft.source_account as AccountName)) {
      setCurrentDraft((prev) => ({ ...prev, source_account: accountNames[0] }))
    }
  }, [accountNames, currentDraft.source_account])

  const accountOptions =
    accountNames.length > 0 && currentDraft.source_account && !accountNames.includes(currentDraft.source_account as AccountName)
      ? [currentDraft.source_account, ...accountNames]
      : accountNames

  const FLOW_LABELS: Record<string, string> = {
    EXPENSE: '💸 Pengeluaran',
    INCOME: '💰 Pemasukan',
    TRANSFER_INTERNAL: '🔄 Transfer',
  }

  // Filter top-level categories by the draft's flow type
  const topCategories = categories.filter((c) => !c.parent_category)
  const allowedCategories = topCategories.filter((c) =>
    isCategoryAllowedForFlow(c.name, currentDraft.flow_type)
  )
  const destinationOptions = accountNames.filter((a) => a !== currentDraft.source_account)

  // Keep category valid when the flow type changes during editing.
  useEffect(() => {
    if (allowedCategories.length === 0) return
    if (!allowedCategories.some((c) => c.name === currentDraft.category)) {
      setCurrentDraft((prev) => ({ ...prev, category: defaultCategoryForFlow(prev.flow_type) }))
    }
  }, [allowedCategories, currentDraft.category])

  async function handleSave() {
    if (savedRef.current || savingRef.current || saved) {
      return
    }
    if (!currentDraft.amount || currentDraft.amount <= 0) {
      setError('Nominal harus lebih dari 0')
      return
    }
    if (Number(currentDraft.amount) > MAX_TRANSACTION_AMOUNT) {
      setError('Nominal terlalu besar. Maksimal Rp 9.999.999.999.999.')
      return
    }
    if (!currentDraft.transaction_date) {
      setError('Tanggal transaksi wajib diisi')
      return
    }
    if (currentDraft.transaction_date > getTodayWib()) {
      setError('Tanggal transaksi tidak boleh di masa depan')
      return
    }

    if (accountNames.length === 0) {
      setError('Belum ada rekening di dompet kamu. Tambahkan dompet dulu di halaman Dompet.')
      return
    }
    if (!currentDraft.source_account || !accountNames.includes(currentDraft.source_account as AccountName)) {
      setError('Rekening sumber tidak valid. Pilih salah satu dompet kamu.')
      return
    }
    if (currentDraft.flow_type === 'TRANSFER_INTERNAL') {
      if (!currentDraft.destination_account) {
        setError('Akun tujuan transfer wajib dipilih')
        return
      }
      if (currentDraft.destination_account === currentDraft.source_account) {
        setError('Akun sumber dan akun tujuan transfer tidak boleh sama')
        return
      }
      if (!accountNames.includes(currentDraft.destination_account as AccountName)) {
        setError('Rekening tujuan transfer tidak ada di dompet kamu.')
        return
      }
    }

    savingRef.current = true
    setSaving(true)
    setError('')
    try {
      const payload: TransactionDraft = {
        ...currentDraft,
        amount: Number(currentDraft.amount),
        description:
          (currentDraft.description || '').trim() ||
          (currentDraft.merchant_name || '').trim() ||
          currentDraft.category ||
          'Transaksi',
        destination_account:
          currentDraft.flow_type === 'TRANSFER_INTERNAL'
            ? currentDraft.destination_account
            : null,
      }
      await insertClientTransaction(payload)
      triggerRefresh()
      savedRef.current = true
      setSaved(true)
      setIsEditing(false)
      onSaved(payload)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal menyimpan transaksi')
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="mt-2.5 bg-amber-50/60 dark:bg-slate-900/90 rounded-2xl border-2 border-dashed border-amber-300 dark:border-amber-500/50 overflow-hidden shadow-xs"
    >
      {/* Header */}
      <div className="px-4 py-2.5 border-b border-amber-200/60 dark:border-amber-500/30 flex items-center justify-between gap-2 bg-amber-100/40 dark:bg-amber-950/20">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-amber-900 dark:text-amber-200 text-xs font-bold uppercase tracking-wider truncate">
            Konfirmasi Draft Transaksi
          </span>
          {label && (
            <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-200/80 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200">
              {label}
            </span>
          )}
        </div>
        {!saved && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsEditing(!isEditing)}
              className="text-amber-800 dark:text-amber-300 hover:text-amber-950 dark:hover:text-amber-100 text-[11px] font-bold flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-200/60 dark:bg-amber-900/40 transition-colors"
            >
              <Pencil className="h-3 w-3" />
              <span>{isEditing ? 'Selesai Edit' : 'Edit Draft'}</span>
            </button>
            {onDiscard && (
              <button
                type="button"
                onClick={onDiscard}
                className="text-amber-700 dark:text-amber-400 hover:text-amber-950 dark:hover:text-amber-200 p-1"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Details */}
      <div className="px-4 py-3 space-y-2 text-xs">
        {/* Flow Type & Amount */}
        <div className="flex items-center justify-between gap-2">
          {isEditing && !saved ? (
            <select
              value={currentDraft.flow_type}
              onChange={(e) => {
                const nextFlow = e.target.value as FlowType
                setError('')
                setCurrentDraft((prev) => {
                  const next: TransactionDraft = { ...prev, flow_type: nextFlow }
                  if (nextFlow === 'TRANSFER_INTERNAL') {
                    if (!next.destination_account || next.destination_account === next.source_account) {
                      const candidate = accountNames.find((a) => a !== next.source_account) || null
                      next.destination_account = candidate
                    }
                    if (!isCategoryAllowedForFlow(next.category, nextFlow)) {
                      next.category = defaultCategoryForFlow(nextFlow)
                    }
                  } else {
                    next.destination_account = null
                    if (!isCategoryAllowedForFlow(next.category, nextFlow)) {
                      next.category = defaultCategoryForFlow(nextFlow)
                    }
                  }
                  return next
                })
              }}
              className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1 text-slate-900 dark:text-slate-100 text-xs font-semibold focus:outline-none"
            >
              <option value="EXPENSE">💸 Pengeluaran</option>
              <option value="INCOME">💰 Pemasukan</option>
              <option value="TRANSFER_INTERNAL">🔄 Transfer</option>
            </select>
          ) : (
            <span className="text-slate-600 dark:text-slate-400 font-medium">
              {FLOW_LABELS[currentDraft.flow_type] ?? currentDraft.flow_type}
            </span>
          )}

          {isEditing && !saved ? (
            <div className="flex items-center gap-1">
              <span className="font-bold text-slate-500">Rp</span>
              <input
                type="number"
                min="1"
                max={MAX_TRANSACTION_AMOUNT}
                value={currentDraft.amount || ''}
                onChange={(e) => {
                  setError('')
                  setCurrentDraft((prev) => ({ ...prev, amount: Number(e.target.value) || 0 }))
                }}
                className="w-28 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1 text-slate-900 dark:text-slate-100 tabular-nums text-xs font-bold text-right focus:outline-none focus:border-emerald-600"
              />
            </div>
          ) : (
            <span
              className={`text-sm font-bold tabular-nums ${
                currentDraft.flow_type === 'INCOME'
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {currentDraft.flow_type === 'INCOME' ? '+' : '-'}
              {formatRupiah(currentDraft.amount)}
            </span>
          )}
        </div>

        {/* Keterangan */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-600 dark:text-slate-400 font-medium">Keterangan</span>
          {isEditing && !saved ? (
            <input
              type="text"
              value={currentDraft.description || ''}
              onChange={(e) => setCurrentDraft((prev) => ({ ...prev, description: e.target.value }))}
              className="flex-1 max-w-[200px] bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1 text-slate-900 dark:text-slate-100 text-xs text-right focus:outline-none focus:border-emerald-600"
            />
          ) : (
            <span className="text-slate-900 dark:text-slate-100 font-bold truncate max-w-[180px]">
              {currentDraft.description || 'Tanpa keterangan'}
            </span>
          )}
        </div>

        {/* Kategori */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-600 dark:text-slate-400 font-medium">Kategori</span>
          {isEditing && !saved ? (
            <select
              value={currentDraft.category}
              onChange={(e) => setCurrentDraft((prev) => ({ ...prev, category: e.target.value }))}
              className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1 text-slate-900 dark:text-slate-100 text-xs focus:outline-none focus:border-emerald-600"
            >
              {allowedCategories.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.emoji || emojiMap[c.name] || '📦'} {c.name}
                </option>
              ))}
            </select>
          ) : (
            <span className="text-slate-900 dark:text-slate-100 font-semibold">
              {CATEGORY_EMOJI[currentDraft.category] ?? emojiMap[currentDraft.category] ?? '📦'} {currentDraft.category}
            </span>
          )}
        </div>

        {/* Sumber Akun */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-600 dark:text-slate-400 font-medium">Sumber Akun</span>
          {isEditing && !saved ? (
            <select
              value={currentDraft.source_account}
              onChange={(e) => {
                const nextSource = e.target.value as AccountName
                setCurrentDraft((prev) => ({
                  ...prev,
                  source_account: nextSource,
                  destination_account:
                    prev.destination_account === nextSource ? null : prev.destination_account,
                }))
              }}
              className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1 text-slate-900 dark:text-slate-100 text-xs font-semibold focus:outline-none focus:border-emerald-600"
            >
              {accountOptions.map((acc) => (
                <option key={acc} value={acc}>
                  {ACCOUNT_LABELS[acc] ?? acc}
                </option>
              ))}
            </select>
          ) : (
            <span className="text-slate-900 dark:text-slate-100 font-bold">
              {ACCOUNT_LABELS[currentDraft.source_account] ?? currentDraft.source_account}
            </span>
          )}
        </div>

        {/* Akun Tujuan (transfer) */}
        {(currentDraft.flow_type === 'TRANSFER_INTERNAL' || currentDraft.destination_account) && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-600 dark:text-slate-400 font-medium">Akun Tujuan</span>
            {isEditing && !saved ? (
              <select
                value={currentDraft.destination_account || ''}
                onChange={(e) =>
                  setCurrentDraft((prev) => ({
                    ...prev,
                    destination_account: (e.target.value || null) as AccountName | null,
                  }))
                }
                className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1 text-slate-900 dark:text-slate-100 text-xs font-semibold focus:outline-none focus:border-emerald-600"
              >
                <option value="">Pilih akun tujuan</option>
                {destinationOptions.map((acc) => (
                  <option key={acc} value={acc}>
                    {ACCOUNT_LABELS[acc] ?? acc}
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-slate-900 dark:text-slate-100 font-bold">
                {currentDraft.destination_account
                  ? ACCOUNT_LABELS[currentDraft.destination_account] ?? currentDraft.destination_account
                  : 'Belum dipilih'}
              </span>
            )}
          </div>
        )}

        {/* Tanggal */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-600 dark:text-slate-400 font-medium">Tanggal</span>
          {saved ? (
            <span className="text-slate-900 dark:text-slate-100 tabular-nums font-bold">
              {currentDraft.transaction_date}
            </span>
          ) : (
            <input
              type="date"
              max={getTodayWib()}
              value={currentDraft.transaction_date}
              onChange={(e) => {
                setError('')
                setCurrentDraft((prev) => ({ ...prev, transaction_date: e.target.value }))
              }}
              className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-0.5 text-slate-900 dark:text-slate-100 tabular-nums text-xs focus:outline-none focus:border-emerald-600"
            />
          )}
        </div>
      </div>

      {/* Action */}
      {error && <p className="px-4 pb-2 text-red-600 dark:text-red-400 text-xs font-semibold">{error}</p>}
      <div className="px-4 pb-3 pt-1">
        {saved ? (
          <div className="flex items-center justify-center gap-2 py-2 bg-emerald-100 dark:bg-emerald-950/40 rounded-xl border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4" />
            <span className="text-xs font-bold">Transaksi Berhasil Dicatat!</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition-all active:scale-[0.99] disabled:opacity-50"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {saving ? 'Menyimpan ke Ledger...' : '✅ Simpan ke Buku Kas'}
          </button>
        )}
      </div>
    </motion.div>
  )
}
