'use client'

import { useId } from 'react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { ThemeToggle } from '@/components/shared/ThemeToggle'
import { MORE_NAV_GROUPS, isNavItemActive, type NavGroup } from './navItems'

interface Props {
  open: boolean
  onClose: () => void
  pathname: string
}

function MoreGroup({ group, pathname, onNavigate }: { group: NavGroup; pathname: string; onNavigate: () => void }) {
  const headingId = useId()
  return (
    <div>
      <p id={headingId} className="px-3 pb-1 text-xs font-medium text-muted-foreground">
        {group.label}
      </p>
      <ul aria-labelledby={headingId} className="grid grid-cols-2 gap-1">
        {group.items.map(({ href, label, icon: Icon }) => {
          const active = isNavItemActive(pathname, href)
          return (
            <li key={href}>
              <Link
                href={href}
                onClick={onNavigate}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex h-11 items-center gap-3 rounded-lg px-3 text-sm text-foreground transition-colors hover:bg-surface-2',
                  active ? 'bg-surface-2 font-semibold' : 'font-medium'
                )}
              >
                <Icon
                  className={cn('h-5 w-5 shrink-0', active ? 'text-primary' : 'text-muted-foreground')}
                  aria-hidden="true"
                />
                <span className="truncate">{label}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** "Lainnya" in the mobile dock: every destination without its own dock slot. */
export function MoreSheet({ open, onClose, pathname }: Props) {
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent title="Menu lainnya">
        <nav aria-label="Menu lainnya" className="space-y-4 py-2">
          {MORE_NAV_GROUPS.map((group) => (
            <MoreGroup key={group.label} group={group} pathname={pathname} onNavigate={onClose} />
          ))}
        </nav>
        <div className="mt-2 flex items-center justify-between border-t border-border px-3 py-3">
          <span className="text-sm text-muted-foreground">Tampilan</span>
          <ThemeToggle size="lg" showLabel />
        </div>
      </SheetContent>
    </Sheet>
  )
}
