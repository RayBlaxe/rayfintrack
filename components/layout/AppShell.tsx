'use client'

import { usePathname } from 'next/navigation'
import { FloatingDock } from './FloatingDock'
import { Sidebar } from './Sidebar'
import { AuthProvider } from '@/context/AuthContext'

interface Props {
  children: React.ReactNode
}

function AppShellContent({ children }: Props) {
  const pathname = usePathname()
  const isAuthPage = pathname === '/login' || pathname === '/register'
  const isAdvisorPage = pathname === '/advisor'
  // Advisor keeps the desktop sidebar like every other page; only the mobile
  // floating dock is hidden there so it never overlaps the chat composer.
  const showNav = !isAuthPage
  const showFloatingDock = showNav && !isAdvisorPage

  return (
    <div className="min-h-dvh w-full bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-50 flex transition-colors">
      {/* Desktop sidebar (lg+ only) */}
      {showNav && <Sidebar />}

      <div className={showNav ? 'flex-1 min-w-0 lg:pl-56' : 'flex-1 min-w-0'}>
        {/* Responsive Fluid Container: 100% width on mobile, centered max-w on tablet/desktop */}
        <div className="relative mx-auto w-full max-w-full md:max-w-2xl lg:max-w-4xl min-h-dvh bg-slate-50 dark:bg-[#090D16] md:border-x border-slate-200/70 dark:border-slate-800/60 transition-colors">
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
          {showFloatingDock && <FloatingDock />}
        </div>
      </div>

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
