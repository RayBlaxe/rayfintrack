'use client'

import { useId } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Plus, Wallet } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { ThemeToggle } from '@/components/shared/ThemeToggle'
import {
  ACCOUNT_NAV_GROUP,
  NAV_GROUPS,
  SCANNER_NAV_ITEM,
  isNavItemActive,
  type NavGroup,
  type NavItem,
} from './navItems'

interface SidebarProps {
  onAddTransaction: () => void
}

function SidebarLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const active = isNavItemActive(pathname, item.href)
  const Icon = item.icon
  return (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex h-9 items-center gap-3 rounded-lg px-3 text-sm transition-colors',
        active
          ? 'bg-surface-2 font-semibold text-foreground'
          : 'font-medium text-muted-foreground hover:bg-surface-2 hover:text-foreground'
      )}
    >
      <Icon
        className={cn('h-4 w-4 shrink-0', active ? 'text-primary' : 'text-muted-foreground')}
        aria-hidden="true"
      />
      <span className="truncate">{item.label}</span>
    </Link>
  )
}

function SidebarGroup({ group, pathname }: { group: NavGroup; pathname: string }) {
  const headingId = useId()
  return (
    <div>
      <p id={headingId} className="px-3 pb-1 text-xs font-medium text-muted-foreground">
        {group.label}
      </p>
      <ul aria-labelledby={headingId} className="space-y-0.5">
        {group.items.map((item) => (
          <li key={item.href}>
            <SidebarLink item={item} pathname={pathname} />
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Desktop-only (lg+) navigation. Below lg the MobileDock takes over. */
export function Sidebar({ onAddTransaction }: SidebarProps) {
  const pathname = usePathname()

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-56 flex-col border-r border-border bg-card lg:flex">
      <Link href="/" className="mx-3 mt-4 flex h-10 items-center gap-2.5 rounded-lg px-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Wallet className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="text-base font-semibold tracking-tight text-foreground">RayFin</span>
      </Link>

      <div className="space-y-0.5 px-3 pt-4">
        <Button
          type="button"
          onClick={onAddTransaction}
          title="Catat transaksi baru (N)"
          className="mb-1 w-full justify-start rounded-lg px-3 shadow-none"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Catat transaksi</span>
          <kbd className="ml-auto rounded-sm border border-primary-foreground/50 px-1.5 font-sans text-xs font-semibold leading-4">
            N
          </kbd>
        </Button>
        <SidebarLink item={SCANNER_NAV_ITEM} pathname={pathname} />
      </div>

      <nav aria-label="Navigasi utama" className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="space-y-5 px-3 py-5">
          {NAV_GROUPS.map((group) => (
            <SidebarGroup key={group.label} group={group} pathname={pathname} />
          ))}
        </div>
        <div className="mt-auto border-t border-border px-3 py-4">
          <SidebarGroup group={ACCOUNT_NAV_GROUP} pathname={pathname} />
        </div>
      </nav>

      <div className="flex items-center justify-between border-t border-border px-6 py-3">
        <span className="text-xs text-muted-foreground">Tampilan</span>
        <ThemeToggle size="sm" showLabel />
      </div>
    </aside>
  )
}
