'use client'

import Link from 'next/link'
import { Camera, MessageSquare, PenLine, type LucideIcon } from 'lucide-react'
import { Sheet, SheetContent } from '@/components/ui/sheet'

interface Props {
  open: boolean
  onClose: () => void
  onAddTransaction: () => void
}

const ROW_CLASS =
  'flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left transition-colors hover:bg-surface-2'

function OptionBody({ icon: Icon, title, hint }: { icon: LucideIcon; title: string; hint: string }) {
  return (
    <>
      <Icon className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
      <span className="min-w-0">
        <span className="block text-sm font-medium text-foreground">{title}</span>
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </span>
    </>
  )
}

/** Long-press options for the dock's + button. */
export function FABMenu({ open, onClose, onAddTransaction }: Props) {
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent title="Catat cepat">
        <button
          type="button"
          onClick={() => {
            onClose()
            onAddTransaction()
          }}
          className={ROW_CLASS}
        >
          <OptionBody icon={PenLine} title="Catat manual" hint="Input cepat via formulir" />
        </button>
        <Link href="/scanner" onClick={onClose} className={ROW_CLASS}>
          <OptionBody icon={Camera} title="Scan struk" hint="Ekstrak otomatis nota / invoice" />
        </Link>
        <Link href="/advisor" onClick={onClose} className={ROW_CLASS}>
          <OptionBody
            icon={MessageSquare}
            title="Tanya AI Advisor"
            hint="Konsultasi natural & catat via chat"
          />
        </Link>
      </SheetContent>
    </Sheet>
  )
}
