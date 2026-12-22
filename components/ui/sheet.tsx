'use client'
import * as React from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { DialogOverlay } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

const Sheet = DialogPrimitive.Root
const SheetClose = DialogPrimitive.Close

interface SheetContentProps extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> {
  title: string
  description?: string
}

/** Bottom sheet: focus trap, Escape and backdrop close come from Radix Dialog. */
const SheetContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  SheetContentProps
>(({ className, title, description, children, ...props }, ref) => (
  <DialogPrimitive.Portal>
    <DialogOverlay />
    <DialogPrimitive.Content
      ref={ref}
      {...(description ? {} : { 'aria-describedby': undefined })}
      className={cn(
        'fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[85dvh] w-full max-w-lg flex-col rounded-t-2xl border border-b-0 border-border bg-card text-card-foreground outline-none',
        'data-[state=open]:animate-sheet-in data-[state=closed]:animate-sheet-out',
        className
      )}
      {...props}
    >
      <div className="flex items-start justify-between gap-3 border-b border-border py-2 pl-4 pr-2">
        <div className="min-w-0 py-2">
          <DialogPrimitive.Title className="truncate text-base font-semibold text-foreground">
            {title}
          </DialogPrimitive.Title>
          {description && (
            <DialogPrimitive.Description className="mt-0.5 text-xs tabular-nums text-muted-foreground">
              {description}
            </DialogPrimitive.Description>
          )}
        </div>
        <SheetClose
          aria-label="Tutup"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </SheetClose>
      </div>
      <div className="overflow-y-auto overscroll-contain p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {children}
      </div>
    </DialogPrimitive.Content>
  </DialogPrimitive.Portal>
))
SheetContent.displayName = 'SheetContent'

export { Sheet, SheetClose, SheetContent }
