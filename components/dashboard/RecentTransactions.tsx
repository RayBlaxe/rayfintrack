'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { motion, AnimatePresence } from 'framer-motion'
import { Transaction, AccountName, FlowType } from '@/types'
import { CATEGORY_EMOJI, ACCOUNT_LABELS } from '@/lib/constants'
import { formatRupiah, formatDateShort } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { Pencil, Trash2, RotateCcw, MoreHorizontal, Receipt, X } from 'lucide-react'
import { deleteTransactionWithSnapshot, restoreTransaction } from '@/lib/queries'
import { triggerRefresh } from '@/lib/realtimeEvents'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { showToast } from '@/components/ui/toast'
import { EmptyState } from '@/components/shared/StateFeedback'
import { EditTransactionModal } from '@/components/transactions/EditTransactionModal'

interface Props {
  transactions: Transaction[]
  title?: string
  onRefresh?: () => void
  showActions?: boolean
  /** Adds a "Lihat semua" link to the header. */
  viewAllHref?: string
  /** Active filter shown as a removable chip, e.g. "12 Des". */
  filterLabel?: string
  onClearFilter?: () => void
}

const AMOUNT_STYLE: Record<FlowType, { sign: string; className: string }> = {
  INCOME: { sign: '+', className: 'text-income' },
  EXPENSE: { sign: '−', className: 'text-expense' },
  TRANSFER_INTERNAL: { sign: '', className: 'text-info' },
}

function txTitle(txn: Transaction) {
  return txn.merchant_name || txn.description || txn.category
}

function accountLabel(acc?: string | null) {
  if (!acc) return ''
  return ACCOUNT_LABELS[acc as AccountName] ?? acc
}

const ICON_BUTTON =
  'flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-2'
const SHEET_ROW =
  'flex h-12 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors hover:bg-surface-2'

export function RecentTransactions({
  transactions,
  title = 'Transaksi terbaru',
  onRefresh,
  showActions = true,
  viewAllHref,
  filterLabel,
  onClearFilter,
}: Props) {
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

  return (
    <>
      <section aria-label={title} className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border px-4 py-4 md:px-5">
          <h2 className="text-base font-semibold text-foreground">{title}</h2>
          {filterLabel ? (
            <button
              type="button"
              onClick={onClearFilter}
              aria-label={`Hapus filter tanggal ${filterLabel}`}
              className="-my-2 inline-flex h-11 items-center gap-1.5 rounded-lg bg-surface-2 px-3 text-sm font-medium tabular-nums text-foreground transition-colors hover:bg-accent md:-my-1 md:h-8"
            >
              {filterLabel}
              <X className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            </button>
          ) : null}
          <span className="ml-auto text-xs tabular-nums text-muted-foreground" aria-live="polite">
            {transactions.length} transaksi
          </span>
          {viewAllHref && (
            <Link
              href={viewAllHref}
              className="-my-2 rounded-lg py-3 text-sm font-semibold text-primary hover:underline"
            >
              Lihat semua<span className="sr-only"> transaksi</span>
            </Link>
          )}
        </div>

        {transactions.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title={filterLabel ? `Tidak ada transaksi pada ${filterLabel}` : 'Belum ada transaksi'}
            description={
              filterLabel
                ? 'Pilih tanggal lain atau hapus filter.'
                : 'Transaksi yang kamu catat akan muncul di sini.'
            }
            action={
              filterLabel ? (
                <Button type="button" variant="outline" onClick={onClearFilter} className="rounded-lg shadow-none">
                  Hapus filter
                </Button>
              ) : undefined
            }
          />
        ) : (
          <ul className="divide-y divide-border">
            {transactions.map((txn) => {
              const amount = AMOUNT_STYLE[txn.flow_type]
              return (
                <li
                  key={txn.id}
                  className={cn(
                    'flex items-center gap-3 py-3 pl-4 transition-colors hover:bg-surface-2/60 md:pl-5',
                    showActions ? 'pr-1 sm:pr-3' : 'pr-4 md:pr-5',
                    deletingId === txn.id && 'pointer-events-none opacity-40'
                  )}
                >
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-base"
                    aria-hidden="true"
                  >
                    {CATEGORY_EMOJI[txn.category] ?? '📦'}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="truncate text-sm font-medium text-foreground">{txTitle(txn)}</p>
                      <p className={cn('shrink-0 text-right text-sm font-semibold tabular-nums', amount.className)}>
                        {amount.sign}
                        {formatRupiah(txn.amount)}
                      </p>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {txn.category} · {accountLabel(txn.source_account)}
                      {txn.destination_account && ` → ${accountLabel(txn.destination_account)}`} ·{' '}
                      <span className="whitespace-nowrap tabular-nums">{formatDateShort(txn.transaction_date)}</span>
                    </p>
                  </div>

                  {showActions && (
                    <>
                      {/* Desktop: direct edit / delete */}
                      <div className="hidden shrink-0 items-center sm:flex">
                        <button
                          type="button"
                          onClick={() => setEditingTx(txn)}
                          title="Edit transaksi"
                          aria-label={`Edit transaksi ${txTitle(txn)}`}
                          className={cn(ICON_BUTTON, 'hover:text-foreground')}
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmTx(txn)}
                          title="Hapus transaksi"
                          aria-label={`Hapus transaksi ${txTitle(txn)}`}
                          className={cn(ICON_BUTTON, 'hover:text-expense')}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>

                      {/* Mobile: single 44x44 overflow menu → action sheet */}
                      <button
                        type="button"
                        onClick={() => setActionTx(txn)}
                        aria-label={`Aksi untuk transaksi ${txTitle(txn)}`}
                        className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-2 sm:hidden"
                      >
                        <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
                      </button>
                    </>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>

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
      <Sheet open={!!actionTx} onOpenChange={(open) => !open && setActionTx(null)}>
        {actionTx && (
          <SheetContent
            title={txTitle(actionTx)}
            description={`${formatRupiah(actionTx.amount)} · ${formatDateShort(actionTx.transaction_date)}`}
          >
            <button
              type="button"
              onClick={() => {
                setEditingTx(actionTx)
                setActionTx(null)
              }}
              className={cn(SHEET_ROW, 'text-foreground')}
            >
              <Pencil className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
              Edit transaksi
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmTx(actionTx)
                setActionTx(null)
              }}
              className={cn(SHEET_ROW, 'text-expense')}
            >
              <Trash2 className="h-5 w-5" aria-hidden="true" />
              Hapus transaksi
            </button>
          </SheetContent>
        )}
      </Sheet>

      {/* Delete confirmation */}
      <Dialog open={!!confirmTx} onOpenChange={(open) => !open && setConfirmTx(null)}>
        {confirmTx && (
          <DialogContent role="alertdialog" className="w-[calc(100%-2rem)]">
            <DialogHeader className="pr-10">
              <DialogTitle>Hapus transaksi?</DialogTitle>
              <DialogDescription>
                <span className="block font-medium text-foreground">{txTitle(confirmTx)}</span>
                <span className="block tabular-nums">
                  {formatRupiah(confirmTx.amount)} · {formatDateShort(confirmTx.transaction_date)}
                </span>
                <span className="mt-3 block">
                  Saldo dompet akan disesuaikan otomatis. Kamu masih bisa membatalkan lewat tombol Urungkan sesaat
                  setelah dihapus.
                </span>
              </DialogDescription>
            </DialogHeader>
            <div className="flex items-center justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setConfirmTx(null)}>
                Batal
              </Button>
              <Button
                type="button"
                variant="destructive"
                className="shadow-none"
                onClick={() => {
                  const target = confirmTx
                  setConfirmTx(null)
                  handleDelete(target)
                }}
              >
                Ya, hapus
              </Button>
            </div>
          </DialogContent>
        )}
      </Dialog>

      {/* Undo Floating Toast */}
      <AnimatePresence>
        {undoSnapshot && (
          <motion.div
            role="status"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="fixed inset-x-4 bottom-24 z-50 mx-auto flex max-w-sm items-center justify-between gap-3 rounded-xl border border-border bg-popover py-2 pl-4 pr-2 text-popover-foreground shadow-lg lg:bottom-8"
          >
            <div className="min-w-0 text-sm">
              <p className="truncate font-medium">Dihapus: {txTitle(undoSnapshot)}</p>
              <p className="text-xs tabular-nums text-muted-foreground">{formatRupiah(undoSnapshot.amount)}</p>
            </div>
            <Button type="button" variant="ghost" onClick={handleUndo} className="h-11 shrink-0 rounded-lg px-3 text-primary">
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Urungkan</span>
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
