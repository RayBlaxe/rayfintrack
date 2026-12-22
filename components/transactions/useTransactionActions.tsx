'use client'

import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Pencil, RotateCcw, Trash2 } from 'lucide-react'
import type { Transaction } from '@/types'
import { formatDateShort, formatRupiah } from '@/lib/formatters'
import { deleteTransactionWithSnapshot, restoreTransaction } from '@/lib/queries'
import { triggerRefresh } from '@/lib/realtimeEvents'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { showToast } from '@/components/ui/toast'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { EditTransactionModal } from '@/components/transactions/EditTransactionModal'
import { txTitle } from '@/components/transactions/transactionDisplay'

const SHEET_ROW =
  'flex h-12 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors hover:bg-surface-2'

/**
 * Edit, delete and undo for a list of transactions. Render `dialogs` once next
 * to the list and call the handlers from its rows.
 */
export function useTransactionActions(onRefresh?: () => void) {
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

  const dialogs = (
    <>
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

      {confirmTx && (
        <ConfirmDialog
          open
          title="Hapus transaksi?"
          description={`${txTitle(confirmTx)}, ${formatRupiah(confirmTx.amount)} pada ${formatDateShort(
            confirmTx.transaction_date
          )}. Saldo dompet akan disesuaikan otomatis. Kamu masih bisa membatalkan lewat tombol Urungkan sesaat setelah dihapus.`}
          confirmLabel="Ya, hapus"
          onClose={() => setConfirmTx(null)}
          onConfirm={() => {
            setConfirmTx(null)
            void handleDelete(confirmTx)
          }}
        />
      )}

      {/* Undo floating toast */}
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
            <Button
              type="button"
              variant="ghost"
              onClick={handleUndo}
              className="h-11 shrink-0 rounded-lg px-3 text-primary"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Urungkan</span>
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )

  return { deletingId, onEdit: setEditingTx, onDelete: setConfirmTx, onOpenMenu: setActionTx, dialogs }
}
