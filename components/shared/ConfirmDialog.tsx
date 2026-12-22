'use client'

import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'

interface Props {
  open: boolean
  title: string
  description: string
  confirmLabel: string
  busyLabel?: string
  /** While true the dialog can't be dismissed and both buttons are disabled. */
  busy?: boolean
  onConfirm: () => void
  onClose: () => void
}

/** Confirmation for a destructive action. Radix handles Escape and focus. */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  busyLabel = 'Menghapus...',
  busy = false,
  onConfirm,
  onClose,
}: Props) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && !busy && onClose()}>
      <DialogContent role="alertdialog" className="w-[calc(100%-2rem)]">
        <DialogHeader className="pr-10">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="break-words">{description}</DialogDescription>
        </DialogHeader>
        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="ghost" disabled={busy} onClick={onClose} className="h-11 md:h-10">
            Batal
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={busy}
            onClick={onConfirm}
            className="h-11 shadow-none md:h-10"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {busy ? busyLabel : confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
