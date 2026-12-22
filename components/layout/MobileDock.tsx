'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ArrowLeftRight, LayoutDashboard, Menu, Plus, Wallet } from 'lucide-react'
import { cn } from '@/lib/utils'
import { FABMenu } from './FABMenu'
import { MoreSheet } from './MoreSheet'
import { DOCK_HREFS, isNavItemActive, type NavItem } from './navItems'

const HOME: NavItem = { href: '/', label: 'Beranda', icon: LayoutDashboard }
const TRANSACTIONS: NavItem = { href: '/transactions', label: 'Transaksi', icon: ArrowLeftRight }
const WALLETS: NavItem = { href: '/wallets', label: 'Dompet', icon: Wallet }

const LONG_PRESS_MS = 400

const SLOT_CLASS =
  'flex h-full w-full flex-col items-center justify-center gap-1 text-xs transition-colors focus-visible:-outline-offset-2'

function slotTone(active: boolean) {
  return active
    ? 'font-semibold text-primary'
    : 'font-medium text-muted-foreground hover:text-foreground'
}

function DockLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const active = isNavItemActive(pathname, item.href)
  const Icon = item.icon
  return (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      className={cn(SLOT_CLASS, slotTone(active))}
    >
      <Icon className="h-5 w-5" aria-hidden="true" />
      <span>{item.label}</span>
    </Link>
  )
}

interface MobileDockProps {
  /** Open the quick-entry transaction modal (1 tap on the + button). */
  onQuickAdd: () => void
}

/** Bottom navigation below lg; the Sidebar replaces it on desktop. */
export function MobileDock({ onQuickAdd }: MobileDockProps) {
  const pathname = usePathname()
  const [fabOpen, setFabOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const pressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const longPressFiredRef = useRef(false)

  const clearPressTimer = () => {
    if (pressTimerRef.current) clearTimeout(pressTimerRef.current)
    pressTimerRef.current = null
  }

  useEffect(() => clearPressTimer, [])

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return
    longPressFiredRef.current = false
    pressTimerRef.current = setTimeout(() => {
      pressTimerRef.current = null
      longPressFiredRef.current = true
      navigator.vibrate?.(15)
      setFabOpen(true)
    }, LONG_PRESS_MS)
  }

  const handleClick = () => {
    // A long-press already opened the options sheet; ignore the trailing click.
    if (longPressFiredRef.current) {
      longPressFiredRef.current = false
      return
    }
    clearPressTimer()
    onQuickAdd()
  }

  const moreActive = !DOCK_HREFS.some((href) => isNavItemActive(pathname, href))

  return (
    <>
      <nav
        aria-label="Navigasi utama"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <ul className="mx-auto grid h-16 max-w-lg grid-cols-5">
          <li>
            <DockLink item={HOME} pathname={pathname} />
          </li>
          <li>
            <DockLink item={TRANSACTIONS} pathname={pathname} />
          </li>
          <li className="flex items-center justify-center">
            <button
              type="button"
              onClick={handleClick}
              onPointerDown={handlePointerDown}
              onPointerUp={clearPressTimer}
              onPointerLeave={clearPressTimer}
              onPointerCancel={clearPressTimer}
              onContextMenu={(e) => e.preventDefault()}
              aria-label="Catat transaksi (tahan untuk opsi lain)"
              className="flex h-12 w-12 touch-manipulation select-none items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform [-webkit-touch-callout:none] active:scale-95"
            >
              <Plus className="h-6 w-6" strokeWidth={2.5} aria-hidden="true" />
            </button>
          </li>
          <li>
            <DockLink item={WALLETS} pathname={pathname} />
          </li>
          <li>
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={moreOpen}
              className={cn(SLOT_CLASS, slotTone(moreActive))}
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
              <span>Lainnya</span>
            </button>
          </li>
        </ul>
      </nav>

      <FABMenu open={fabOpen} onClose={() => setFabOpen(false)} onAddTransaction={onQuickAdd} />
      <MoreSheet open={moreOpen} onClose={() => setMoreOpen(false)} pathname={pathname} />
    </>
  )
}
