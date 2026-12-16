'use client'

import { useEffect, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { FloatingDock } from './FloatingDock'
import { Sidebar } from './Sidebar'
import { AuthProvider } from '@/context/AuthContext'
import { AddTransactionModal } from '@/components/transactions/AddTransactionModal'

interface Props {
  children: React.ReactNode
}

function AppShellContent({ children }: Props) {
  const pathname = usePathname()
  const router = useRouter()
  const isAuthPage = pathname === '/login' || pathname === '/register'
  const isAdvisorPage = pathname === '/advisor'
  const isDashboardPage = pathname === '/'
  // Advisor keeps the desktop sidebar like every other page; only the mobile
  // floating dock is hidden there so it never overlaps the chat composer.
  const showNav = !isAuthPage
  const showFloatingDock = showNav && !isAdvisorPage
  const [addOpen, setAddOpen] = useState(false)

  // 1-Tap quick entry: PWA shortcut `/?action=add` opens the modal once, then
  // strips the query param so a refresh does not reopen it.
  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    if (params.get('action') !== 'add') return
    setAddOpen(true)
    router.replace(pathname)
  }, [pathname, router])

  // Global `N` shortcut for desktop quick entry. Ignored while typing or when
  // another modal is already open.
  useEffect(() => {
    if (isAuthPage) return
    function handleKeyDown(e: KeyboardEvent) {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key.toLowerCase() !== 'n') return
      const target = e.target as HTMLElement | null
      if (target) {
        const tag = target.tagName
        if (
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          target.isContentEditable
        ) {
          return
        }
      }
      if (
        document.querySelector(
          '[role="dialog"], [aria-modal="true"], .fixed.inset-0.z-50'
        )
      ) {
        return
      }
      e.preventDefault()
      setAddOpen(true)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isAuthPage])

  return (
    <div className="min-h-dvh w-full bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-50 flex transition-colors">
      {/* Desktop sidebar (lg+ only) */}
      {showNav && <Sidebar onAddTransaction={() => setAddOpen(true)} />}

      <div className={showNav ? 'flex-1 min-w-0 lg:pl-56' : 'flex-1 min-w-0'}>
        {/* Responsive Fluid Container: 100% width on mobile, centered max-w on tablet/desktop.
            The dashboard is wider on desktop so the 2-column grid has room to breathe. */}
        <div
          className={`relative mx-auto w-full max-w-full md:max-w-2xl min-h-dvh bg-slate-50 dark:bg-[#090D16] md:border-x border-slate-200/70 dark:border-slate-800/60 transition-colors ${
            isDashboardPage ? 'lg:max-w-6xl xl:max-w-7xl' : 'lg:max-w-4xl'
          }`}
        >
          {/* Main content: full viewport lock on /advisor, bottom-padded on standard pages */}
          <main
            className={
              isAuthPage
                ? ''
                : isAdvisorPage
                ? 'h-[100dvh] overflow-hidden'
                : 'pb-36 lg:pb-12 pt-[env(safe-area-inset-top)]'
            }
          >
            {children}
          </main>
          {/* Floating dock: mobile & tablet only; the Sidebar replaces it on lg+ */}
          {showFloatingDock && <FloatingDock onQuickAdd={() => setAddOpen(true)} />}
        </div>
      </div>

      {showNav && (
        <AddTransactionModal open={addOpen} onClose={() => setAddOpen(false)} />
      )}

      {/* Desktop ambient bg */}
      <div
        className="fixed inset-0 -z-10 hidden md:block pointer-events-none"
        style={{
          background: 'radial-gradient(ellipse at 50% 0%, rgba(16, 185, 129, 0.12) 0%, transparent 65%)',
        }}
      />
    </div>
  )
}

export function AppShell({ children }: Props) {
  return (
    <AuthProvider>
      <AppShellContent>{children}</AppShellContent>
    </AuthProvider>
  )
}
