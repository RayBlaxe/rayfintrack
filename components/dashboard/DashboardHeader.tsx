'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { Bell } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { NotificationModal } from './NotificationModal'
import { PageHeader } from '@/components/shared/PageHeader'
import { ThemeToggle } from '@/components/shared/ThemeToggle'
import { BudgetWithSpending, Account, Goal } from '@/types'

interface Props {
  budgets?: BudgetWithSpending[]
  accounts?: Account[]
  goals?: Goal[]
  todayFoodExpense?: number
  foodDailyLimit?: number
  safeToSpendDaily?: number
  budgetExhausted?: boolean
  /** Slot for the month picker. */
  month?: ReactNode
}

function getGreeting(): string {
  const h = new Date().getHours()
  if (h < 5) return 'Selamat malam'
  if (h < 11) return 'Selamat pagi'
  if (h < 15) return 'Selamat siang'
  if (h < 19) return 'Selamat sore'
  return 'Selamat malam'
}

export function DashboardHeader({
  budgets = [],
  accounts = [],
  goals = [],
  todayFoodExpense = 0,
  foodDailyLimit = 50000,
  safeToSpendDaily = 0,
  budgetExhausted = false,
  month,
}: Props) {
  const { user, isLoading } = useAuth()
  const [notificationOpen, setNotificationOpen] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  // Depends on the visitor's clock, so it is only known after mount (the page
  // itself is prerendered). A non-breaking space holds the line meanwhile.
  const [greeting, setGreeting] = useState('\u00a0')

  useEffect(() => {
    setGreeting(getGreeting())
  }, [])

  // No hardcoded fallback name — show a neutral placeholder until the profile loads.
  const displayName = user?.username || process.env.NEXT_PUBLIC_USER_NAME || ''
  const greetingPending = isLoading && !displayName

  return (
    <>
      <PageHeader
        title={
          greetingPending ? (
            <>
              <span className="sr-only">Dashboard</span>
              <span className="block h-7 w-36 animate-pulse rounded-md bg-muted md:h-8" aria-hidden="true" />
            </>
          ) : displayName ? (
            `Halo, ${displayName}`
          ) : (
            'Dashboard'
          )
        }
        description={greeting}
        actions={
          <>
            {/* Mobile/tablet only; the Sidebar has its own switch on desktop. */}
            <ThemeToggle size="lg" className="lg:hidden" />
            <button
              type="button"
              onClick={() => setNotificationOpen(true)}
              aria-label={unreadCount > 0 ? `Lihat notifikasi, ${unreadCount} belum dibaca` : 'Lihat notifikasi'}
              className="relative flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground lg:h-[38px] lg:w-[38px]"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-expense" aria-hidden="true" />
              )}
            </button>
          </>
        }
        month={month}
      />

      <NotificationModal
        open={notificationOpen}
        onClose={() => setNotificationOpen(false)}
        budgets={budgets}
        accounts={accounts}
        goals={goals}
        todayFoodExpense={todayFoodExpense}
        foodDailyLimit={foodDailyLimit}
        safeToSpendDaily={safeToSpendDaily}
        budgetExhausted={budgetExhausted}
        onUnreadCountChange={setUnreadCount}
      />
    </>
  )
}
