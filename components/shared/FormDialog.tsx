'use client'

import { cloneElement, isValidElement, useId, type HTMLAttributes, type ReactNode } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

/** Inputs and selects in dialogs. 16px on mobile so iOS doesn't zoom in. */
export const FIELD_CLASS =
  'h-11 w-full rounded-lg border border-input bg-card px-3 text-base text-foreground placeholder:text-muted-foreground aria-invalid:border-expense disabled:opacity-60 md:text-sm'

/** Field labels and fieldset legends in dialogs. */
export const LABEL_CLASS = 'mb-1.5 block text-xs font-medium text-foreground'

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

interface FormFieldProps {
  label: string
  hint?: ReactNode
  /** Marks the control invalid and is read out as part of its description. */
  error?: string
  /** A single input, select or textarea. */
  children: ReactNode
}

/** A labelled control. Hint and error are tied to it through aria-describedby. */
export function FormField({ label, hint, error, children }: FormFieldProps) {
  const id = useId()
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined

  return (
    <div className="min-w-0">
      <label className="block">
        <span className={LABEL_CLASS}>{label}</span>
        {isValidElement<HTMLAttributes<HTMLElement>>(children)
          ? cloneElement(children, { 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined })
          : children}
      </label>
      <FieldError id={errorId} message={error} />
      {hint && (
        <p id={hintId} className="mt-1.5 text-xs text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  )
}

/** Error under a single field. Errors for the whole form use FormError. */
export function FieldError({ id, message }: { id?: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} className="mt-1.5 text-xs font-medium text-expense">
      {message}
    </p>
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
