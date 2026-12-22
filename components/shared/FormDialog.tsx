'use client'

import type { ReactNode } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

/** Inputs and selects in dialogs. 16px on mobile so iOS doesn't zoom in. */
export const FIELD_CLASS =
  'h-11 w-full rounded-lg border border-input bg-card px-3 text-base text-foreground placeholder:text-muted-foreground disabled:opacity-60 md:text-sm'

interface FormDialogProps {
  open: boolean
  onClose: () => void
  title: string
  description: ReactNode
  /** While true, Escape and clicking outside don't close the dialog. */
  busy?: boolean
  className?: string
  children: ReactNode
}

/** FormDialog className for long forms: the form owns a scrolling body and a fixed footer. */
export const FIXED_FOOTER_DIALOG = 'flex max-w-lg flex-col overflow-hidden'

/** Dialog around a form. Radix handles Escape, focus trapping and scroll lock. */
export function FormDialog({
  open,
  onClose,
  title,
  description,
  busy = false,
  className,
  children,
}: FormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && !busy && onClose()}>
      <DialogContent
        // Focus the dialog, not its first input, so phones don't pop the keyboard open.
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          if (e.currentTarget instanceof HTMLElement) e.currentTarget.focus()
        }}
        className={cn('max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto outline-none', className)}
      >
        <DialogHeader className="pr-10">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  )
}

/** A labelled control. Wrapping it in the label links the two without ids. */
export function FormField({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-foreground">{label}</span>
        {children}
      </label>
      {hint && <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

export function FormError({ message }: { message: string }) {
  if (!message) return null
  return (
    <p role="alert" className="text-sm text-expense">
      {message}
    </p>
  )
}
