'use client'

import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Transaction, AccountName } from '@/types'
import { CATEGORY_EMOJI, ACCOUNT_LABELS } from '@/lib/constants'
import { formatRupiah, formatDateShort } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import {
  ArrowUpRight,
  ArrowDownRight,
  ArrowLeftRight,
  Pencil,
  Trash2,
  RotateCcw,
  MoreHorizontal,
} from 'lucide-react'
import { deleteTransactionWithSnapshot, restoreTransaction } from '@/lib/queries'
import { triggerRefresh } from '@/lib/realtimeEvents'
import { showToast } from '@/components/ui/toast'
import { EditTransactionModal } from '@/components/transactions/EditTransactionModal'

interface Props {
  transactions: Transaction[]
  title?: string
  onRefresh?: () => void
  showActions?: boolean
}

function FlowIcon({ type }: { type: string }) {
  if (type === 'INCOME') return <ArrowUpRight className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
  if (type === 'TRANSFER_INTERNAL') return <ArrowLeftRight className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
  return <ArrowDownRight className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
}

function amountColor(type: string) {
  if (type === 'INCOME') return 'text-emerald-700 dark:text-emerald-400'
  if (type === 'TRANSFER_INTERNAL') return 'text-teal-700 dark:text-teal-400'
  return 'text-slate-900 dark:text-slate-100'
}

function amountSign(type: string) {
  if (type === 'INCOME') return '+'
  if (type === 'TRANSFER_INTERNAL') return ''
  return '-'
}

function txTitle(txn: Transaction) {
  return txn.merchant_name || txn.description || txn.category
}

function accountLabel(acc?: string | null) {
  if (!acc) return ''
  return ACCOUNT_LABELS[acc as AccountName] ?? acc
}

export function RecentTransactions({ transactions, title = 'Aktivitas Terkini', onRefresh, showActions = true }: Props) {
  const [editingTx, setEditingTx] = useState<Transaction | null>(null)
  const [actionTx, setActionTx] = useState<Transaction | null>(null)
  const [confirmTx, setConfirmTx] = useState<Transaction | null>(null)
  const [undoSnapshot, setUndoSnapshot] = useState<Transaction | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  async function handleDelete(txn: Transaction) {
    try {
      setDeletingId(txn.id)
      const snapshot = await deleteTransactionWithSnapshot(txn.id)
      setUndoSnapshot(snapshot)
      triggerRefresh()
      onRefresh?.()

      // Automatically hide undo toast after 6 seconds
      setTimeout(() => {
        setUndoSnapshot((prev) => (prev?.id === snapshot.id ? null : prev))
      }, 6000)
    } catch (err: any) {
      showToast(`Gagal menghapus transaksi: ${err?.message || err}`, 'error')
    } finally {
      setDeletingId(null)
    }
  }

  async function handleUndo() {
    if (!undoSnapshot) return
    try {
      await restoreTransaction(undoSnapshot)
      setUndoSnapshot(null)
      triggerRefresh()
      onRefresh?.()
    } catch (err: any) {
      showToast(`Gagal memulihkan transaksi: ${err?.message || err}`, 'error')
    }
  }

  if (transactions.length === 0) {
    return (
      <div className="bg-white dark:bg-[#111827] rounded-3xl border border-slate-200 dark:border-slate-800 p-8 text-center shadow-sm">
        <p className="text-3xl mb-3">🧾</p>
        <p className="text-slate-500 dark:text-slate-400 text-sm font-medium">Belum ada transaksi</p>
      </div>
    )
  }

  return (
    <>
      <div className="bg-white dark:bg-[#111827] rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden transition-colors">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-slate-900 dark:text-slate-50 font-bold text-sm tracking-tight">{title}</h2>
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{transactions.length} transaksi</span>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {transactions.map((txn, i) => (
            <motion.div
              key={txn.id}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: Math.min(i * 0.015, 0.3) }}
              className={cn(
                'flex items-center gap-3 sm:gap-4 px-4 sm:px-5 py-3 sm:py-3.5 hover:bg-slate-50/80 dark:hover:bg-slate-900/50 transition-colors group',
                deletingId === txn.id && 'opacity-40 pointer-events-none'
              )}
            >
              {/* Icon */}
              <div className="h-10 w-10 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-lg flex-shrink-0 shadow-2xs">
                {CATEGORY_EMOJI[txn.category] ?? '📦'}
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <p className="text-slate-900 dark:text-slate-100 text-sm font-bold truncate">
                  {txTitle(txn)}
                </p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <FlowIcon type={txn.flow_type} />
                  <span className="text-slate-500 dark:text-slate-400 text-xs font-medium truncate">
                    {accountLabel(txn.source_account)}
                    {txn.destination_account && ` ➔ ${accountLabel(txn.destination_account)}`}
                    {' · '}
                    {formatDateShort(txn.transaction_date)}
                  </span>
                </div>
                {/* Amount — stacked under the title on mobile so the title keeps its width */}
                <p className={cn('sm:hidden mt-1 text-sm font-bold tabular-nums', amountColor(txn.flow_type))}>
                  {amountSign(txn.flow_type)}{formatRupiah(txn.amount)}
                </p>
              </div>

              {/* Amount — desktop */}
              <p className={cn('hidden sm:block text-sm font-bold tabular-nums flex-shrink-0', amountColor(txn.flow_type))}>
                {amountSign(txn.flow_type)}{formatRupiah(txn.amount)}
              </p>

              {/* Actions */}
              {showActions && (
                <>
                  {/* Desktop: direct Edit / Delete (36px targets) */}
                  <div className="hidden sm:flex items-center gap-1 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => setEditingTx(txn)}
                      title="Edit Transaksi"
                      aria-label={`Edit transaksi ${txTitle(txn)}`}
                      className="h-9 w-9 flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmTx(txn)}
                      title="Hapus Transaksi"
                      aria-label={`Hapus transaksi ${txTitle(txn)}`}
                      className="h-9 w-9 flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Mobile: single 44x44 overflow menu → action sheet */}
                  <button
                    type="button"
                    onClick={() => setActionTx(txn)}
                    aria-label={`Aksi untuk transaksi ${txTitle(txn)}`}
                    className="sm:hidden h-11 w-11 -my-2 -mr-1 flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 active:bg-slate-100 transition-colors flex-shrink-0"
                  >
                    <MoreHorizontal className="h-5 w-5" />
                  </button>
                </>
              )}
            </motion.div>
          ))}
        </div>
      </div>

      {/* Edit Modal */}
      <EditTransactionModal
        transaction={editingTx}
        open={!!editingTx}
        onClose={() => setEditingTx(null)}
        onSaved={() => {
          onRefresh?.()
          triggerRefresh()
        }}
      />

      {/* Mobile action sheet */}
      <AnimatePresence>
        {actionTx && (
          <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-xs"
              onClick={() => setActionTx(null)}
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Aksi transaksi"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              className="relative w-full sm:max-w-sm bg-white dark:bg-[#111827] rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-1"
            >
              <div className="px-3 pb-2">
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">{txTitle(actionTx)}</p>
                <p className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  {formatRupiah(actionTx.amount)} · {formatDateShort(actionTx.transaction_date)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const t = actionTx
                  setActionTx(null)
                  setEditingTx(t)
                }}
                className="w-full flex items-center gap-3 px-3 py-3.5 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors min-h-[48px]"
              >
                <Pencil className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">Edit Transaksi</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const t = actionTx
                  setActionTx(null)
                  setConfirmTx(t)
                }}
                className="w-full flex items-center gap-3 px-3 py-3.5 rounded-2xl hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors min-h-[48px]"
              >
                <Trash2 className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                <span className="text-sm font-semibold text-rose-600 dark:text-rose-400">Hapus Transaksi</span>
              </button>
              <button
                type="button"
                onClick={() => setActionTx(null)}
                className="w-full px-3 py-3 rounded-2xl text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors min-h-[48px]"
              >
                Batal
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete confirmation dialog (replaces window.confirm) */}
      <AnimatePresence>
        {confirmTx && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-xs"
              onClick={() => setConfirmTx(null)}
            />
            <motion.div
              role="alertdialog"
              aria-modal="true"
              aria-label="Konfirmasi hapus transaksi"
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              className="relative w-full max-w-sm bg-white dark:bg-[#111827] rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4"
            >
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-2xl bg-rose-100 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/50 flex items-center justify-center flex-shrink-0">
                  <Trash2 className="h-5 w-5 text-rose-600 dark:text-rose-400" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Hapus transaksi?</h3>
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 truncate mt-0.5">
                    {txTitle(confirmTx)}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                    {formatRupiah(confirmTx.amount)} · {formatDateShort(confirmTx.transaction_date)}
                  </p>
                </div>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Saldo dompet akan disesuaikan otomatis. Kamu masih bisa membatalkan lewat tombol Urungkan sesaat setelah dihapus.
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmTx(null)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const t = confirmTx
                    setConfirmTx(null)
                    handleDelete(t)
                  }}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md transition-all active:scale-95"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Ya, Hapus</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Undo Floating Toast */}
      <AnimatePresence>
        {undoSnapshot && (
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed bottom-24 lg:bottom-8 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3.5 bg-slate-900 dark:bg-slate-800 text-white border border-slate-700/80 px-4 py-3 rounded-2xl shadow-2xl max-w-[92vw]"
          >
            <div className="text-xs">
              <p className="font-semibold truncate max-w-[180px] sm:max-w-[260px]">
                Dihapus: {undoSnapshot.description || undoSnapshot.category}
              </p>
              <p className="text-slate-400 tabular-nums text-[11px]">{formatRupiah(undoSnapshot.amount)}</p>
            </div>
            <button
              onClick={handleUndo}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-sm transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Urungkan</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
