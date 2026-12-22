'use client'

import { useState } from 'react'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { showToast } from '@/components/ui/toast'
import { friendlyTransactionError } from '@/lib/errorMessages'

export interface DeleteRequest {
  title: string
  /** What the user loses, and what stays. */
  description: string
  successMessage: string
  run: () => Promise<void>
}

/** Ask before deleting. Render `confirmDialog` once and call `requestDelete` from the rows. */
export function useConfirmDelete() {
  const [request, setRequest] = useState<DeleteRequest | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleConfirm(current: DeleteRequest) {
    setBusy(true)
    try {
      await current.run()
      setRequest(null)
      showToast(current.successMessage)
    } catch (err) {
      showToast(friendlyTransactionError(err, 'Gagal menghapus. Coba lagi.'), 'error')
    } finally {
      setBusy(false)
    }
  }

  const confirmDialog = request && (
    <ConfirmDialog
      open
      title={request.title}
      description={request.description}
      confirmLabel="Ya, hapus"
      busy={busy}
      onClose={() => setRequest(null)}
      onConfirm={() => void handleConfirm(request)}
    />
  )

  return { requestDelete: setRequest, confirmDialog }
}
