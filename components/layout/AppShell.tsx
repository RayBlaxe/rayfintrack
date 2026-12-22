'use client'

import { useCallback, useEffect, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { MobileDock } from './MobileDock'
import { Sidebar } from './Sidebar'
import { AuthProvider } from '@/context/AuthContext'
import { QuickAddProvider } from '@/context/QuickAddContext'
import { InstallPromptBanner } from '@/components/pwa/InstallPromptBanner'
import { AddTransactionModal } from '@/components/transactions/AddTransactionModal'
import { cn } from '@/lib/utils'

interface Props {
  children: React.ReactNode
}

/** Forms, settings and the chat read better in a narrow column. */
const NARROW_ROUTES = ['/profile', '/settings', '/scanner', '/advisor']

/** Horizontal page gutter: 16px on mobile, 20px from md. Pages never add their own. */
const GUTTER = 'px-4 md:px-5'

function AppShellContent({ children }: Props) {
  const pathname = usePathname()
  const router = useRouter()
  const isAuthPage = pathname === '/login' || pathname === '/register'
  const isAdvisorPage = pathname === '/advisor'
  const isNarrow = NARROW_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  )
  const [addOpen, setAddOpen] = useState(false)
  const openQuickAdd = useCallback(() => setAddOpen(true), [])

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
          '[role="dialog"], [role="alertdialog"], [aria-modal="true"], .fixed.inset-0.z-50'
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

  if (isAuthPage) {
    return (
      <div className="min-h-dvh bg-background text-foreground">
        <div className={GUTTER}>
          <InstallPromptBanner />
        </div>
        <main>{children}</main>
      </div>
    )
  }

  return (
    <QuickAddProvider value={openQuickAdd}>
      <div className="min-h-dvh bg-background text-foreground">
        <Sidebar onAddTransaction={openQuickAdd} />

        <div className="lg:pl-56">
          <div
            className={cn(
              'mx-auto w-full',
              isNarrow ? 'max-w-3xl' : 'max-w-6xl',
              // The chat fills the viewport and scrolls internally.
              isAdvisorPage && 'flex h-dvh flex-col overflow-hidden'
            )}
          >
            <div className={cn(GUTTER, 'shrink-0')}>
              <InstallPromptBanner />
            </div>
            <main
              className={
                isAdvisorPage
                  ? 'min-h-0 flex-1'
                  : cn(
                      GUTTER,
                      // Bottom space clears the 64px dock below lg.
                      'pb-[calc(6rem+env(safe-area-inset-bottom))] pt-[calc(1.25rem+env(safe-area-inset-top))] lg:pb-12 lg:pt-8'
                    )
              }
            >
              {children}
            </main>
          </div>
        </div>

        {/* Hidden on the advisor so it never covers the chat composer; the chat
            header has its own back link there. */}
        {!isAdvisorPage && <MobileDock onQuickAdd={openQuickAdd} />}

        <AddTransactionModal open={addOpen} onClose={() => setAddOpen(false)} />
      </div>
    </QuickAddProvider>
  )
}

export function AppShell({ children }: Props) {
  return (
    <AuthProvider>
      <AppShellContent>{children}</AppShellContent>
    </AuthProvider>
  )
}
