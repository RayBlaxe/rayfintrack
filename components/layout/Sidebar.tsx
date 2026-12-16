'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard,
  ArrowLeftRight,
  PieChart,
  Wallet,
  Target,
  Camera,
  Bot,
  User,
  Lightbulb,
  FolderTree,
  Brain,
  ReceiptText,
  Plus,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { ThemeToggle } from '@/components/shared/ThemeToggle'

export const APP_NAV_ITEMS = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/wallets', label: 'Dompet & Aset', icon: Wallet },
  { href: '/transactions', label: 'Transaksi', icon: ArrowLeftRight },
  { href: '/budgets', label: 'Budget', icon: PieChart },
  { href: '/bills', label: 'Langganan & Tagihan', icon: ReceiptText },
  { href: '/insights', label: 'Financial Insights', icon: Lightbulb },
  { href: '/goals', label: 'Target Finansial', icon: Target },
  { href: '/scanner', label: 'Scan Struk', icon: Camera },
  { href: '/advisor', label: 'AI Advisor', icon: Bot },
  { href: '/settings/categories', label: 'Kategori Kustom', icon: FolderTree },
  { href: '/settings/ai-rules', label: 'Aturan AI Personal', icon: Brain },
  { href: '/profile', label: 'Profil Saya', icon: User },
] as const

/**
 * Desktop-only (lg+) sidebar. Hidden on mobile/tablet, where the floating dock
 * serves as the primary navigation.
 */
interface SidebarProps {
  onAddTransaction?: () => void
}

export function Sidebar({ onAddTransaction }: SidebarProps) {
  const pathname = usePathname()

  return (
    <aside
      aria-label="Navigasi utama"
      className="hidden lg:flex flex-col fixed left-0 top-0 bottom-0 z-40 w-56 bg-white dark:bg-[#111827] border-r border-slate-200 dark:border-slate-800 transition-colors"
    >
      {/* Brand */}
      <div className="flex items-center gap-2.5 px-5 py-5 border-b border-slate-100 dark:border-slate-800/80">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 dark:bg-emerald-500 shadow-sm shadow-emerald-500/20">
          <Wallet className="h-5 w-5 text-white dark:text-slate-950" />
        </div>
        <div>
          <span className="font-bold text-lg text-slate-900 dark:text-slate-50 tracking-tight">RayFin</span>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium -mt-1">Wealth & Expense</p>
        </div>
      </div>

      {/* Quick-add CTA */}
      {onAddTransaction && (
        <div className="px-3 pt-3">
          <button
            type="button"
            onClick={onAddTransaction}
            title="Catat transaksi baru (N)"
            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm shadow-emerald-500/20 transition-all active:scale-95"
          >
            <Plus className="h-4 w-4" strokeWidth={2.75} />
            <span>Catat Transaksi</span>
            <kbd className="ml-auto text-[10px] font-semibold bg-white/20 rounded-md px-1.5 py-0.5 leading-none">N</kbd>
          </button>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
        {APP_NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || (href !== '/' && pathname.startsWith(`${href}/`))
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all',
                active
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
              )}
            >
              <Icon
                className={cn(
                  'h-4 w-4 shrink-0',
                  active ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400 dark:text-slate-500'
                )}
              />
              <span>{label}</span>
            </Link>
          )
        })}
      </nav>

      {/* Footer with Theme Switcher */}
      <div className="p-4 border-t border-slate-100 dark:border-slate-800/80 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Tampilan</span>
          <ThemeToggle size="sm" showLabel />
        </div>
        <p className="text-[11px] text-slate-400 dark:text-slate-500 text-center">RayFin Personal Finance</p>
      </div>
    </aside>
  )
}
