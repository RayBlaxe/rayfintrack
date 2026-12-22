'use client'

import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, XCircle, Info } from 'lucide-react'

type ToastType = 'success' | 'error' | 'info'

interface ToastItem {
  id: number
  message: string
  type: ToastType
}

type Listener = (item: ToastItem) => void

let listeners: Listener[] = []
let counter = 0

/**
 * Fire a toast from anywhere (client-side). Rendered by <Toaster /> in the root layout.
 */
export function showToast(message: string, type: ToastType = 'success', durationMs = 2600) {
  if (typeof window === 'undefined') return
  const item: ToastItem = { id: ++counter, message, type }
  listeners.forEach((l) => l(item))
}

const ICONS = {
  success: CheckCircle2,
  error: XCircle,
  info: Info,
}

const STYLES: Record<ToastType, string> = {
  success: 'bg-popover text-popover-foreground border-border',
  error: 'bg-destructive text-destructive-foreground border-transparent',
  info: 'bg-popover text-popover-foreground border-border',
}

const ICON_STYLES: Record<ToastType, string> = {
  success: 'text-income',
  error: '',
  info: 'text-info',
}

export function Toaster() {
  const [toasts, setToasts] = useState<ToastItem[]>([])

  useEffect(() => {
    const listener: Listener = (item) => {
      setToasts((prev) => [...prev.slice(-2), item])
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== item.id))
      }, 2600)
    }
    listeners.push(listener)
    return () => {
      listeners = listeners.filter((l) => l !== listener)
    }
  }, [])

  return (
    <div
      aria-live="polite"
      className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[70] flex flex-col items-center gap-2 pointer-events-none px-4 w-full max-w-sm"
    >
      <AnimatePresence>
        {toasts.map((t) => {
          const Icon = ICONS[t.type]
          return (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl shadow-2xl border text-xs font-semibold w-fit max-w-full ${STYLES[t.type]}`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${ICON_STYLES[t.type]}`} />
              <span className="truncate">{t.message}</span>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}
