'use client'

import { useState, useEffect } from 'react'
import { AlertTriangle, CircleCheck, Info } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FormDialog } from '@/components/shared/FormDialog'
import { formatRupiah, getMonthYearKey } from '@/lib/formatters'
import { BudgetWithSpending, Account, Goal } from '@/types'
import { isDebtAccountName } from '@/lib/bankThemes'
import { cn } from '@/lib/utils'

export interface FinancialNotification {
  id: string
  type: 'DANGER' | 'WARNING' | 'SUCCESS' | 'INFO'
  title: string
  message: string
  timestamp: string
}

const TYPE_STYLE = {
  DANGER: { icon: AlertTriangle, className: 'text-expense' },
  WARNING: { icon: AlertTriangle, className: 'text-warning' },
  SUCCESS: { icon: CircleCheck, className: 'text-income' },
  INFO: { icon: Info, className: 'text-info' },
}

interface Props {
  open: boolean
  onClose: () => void
  budgets: BudgetWithSpending[]
  accounts: Account[]
  goals: Goal[]
  todayFoodExpense: number
  foodDailyLimit: number
  safeToSpendDaily: number
  /** This month's total budget is used up exactly. */
  budgetExhausted?: boolean
  onUnreadCountChange?: (count: number) => void
}

const READ_KEY = 'rayfin_read_notifications'

export function NotificationModal({
  open,
  onClose,
  budgets,
  accounts,
  goals,
  todayFoodExpense,
  foodDailyLimit,
  safeToSpendDaily,
  budgetExhausted = false,
  onUnreadCountChange,
}: Props) {
  const [readIds, setReadIds] = useState<string[]>([])
  const [notifications, setNotifications] = useState<FinancialNotification[]>([])
  const [browserPermission, setBrowserPermission] = useState<NotificationPermission>('default')

  // Check browser notification permission
  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setBrowserPermission(Notification.permission)
    }
  }, [])

  // Load read notification IDs
  useEffect(() => {
    try {
      const stored = localStorage.getItem(READ_KEY)
      if (stored) {
        setReadIds(JSON.parse(stored))
      }
    } catch (e) {
      console.error(e)
    }
  }, [])

  // Generate dynamic alerts based on live data
  useEffect(() => {
    const list: FinancialNotification[] = []
    const now = new Date()
    const timeStr = 'Hari ini'

    // 1. Food Daily Limit Alert
    if (foodDailyLimit > 0 && todayFoodExpense > 0) {
      if (todayFoodExpense > foodDailyLimit) {
        list.push({
          id: `food-over-${now.toISOString().split('T')[0]}`,
          type: 'DANGER',
          title: 'Limit Harian Makanan Terlampaui!',
          message: `Pengeluaran makan hari ini ${formatRupiah(todayFoodExpense)}, melewati target ${formatRupiah(foodDailyLimit)}/hari (lebih ${formatRupiah(todayFoodExpense - foodDailyLimit)}).`,
          timestamp: timeStr,
        })
      } else if (todayFoodExpense / foodDailyLimit >= 0.8) {
        list.push({
          id: `food-warn-${now.toISOString().split('T')[0]}`,
          type: 'WARNING',
          title: todayFoodExpense === foodDailyLimit ? 'Limit Makan Hari Ini Habis' : 'Mendekati Limit Makan Hari Ini',
          message: `Sudah terpakai ${formatRupiah(todayFoodExpense)} dari limit harian ${formatRupiah(foodDailyLimit)}. Sisa alokasi ${formatRupiah(foodDailyLimit - todayFoodExpense)}.`,
          timestamp: timeStr,
        })
      }
    }

    // 2. Overbudget Categories (Monthly)
    budgets.forEach((b) => {
      if (b.remaining < 0) {
        list.push({
          id: `budget-over-${b.category}`,
          type: 'DANGER',
          title: `Melebihi anggaran: ${b.category}`,
          message: `Pengeluaran sudah mencapai ${formatRupiah(b.spent)} dari anggaran ${formatRupiah(b.limit_amount)}. Melebihi anggaran sebesar ${formatRupiah(-b.remaining)}.`,
          timestamp: 'Bulan ini',
        })
      } else if (b.remaining === 0) {
        list.push({
          id: `budget-spent-${b.category}`,
          type: 'WARNING',
          title: `Anggaran habis: ${b.category}`,
          message: `Anggaran ${formatRupiah(b.limit_amount)} sudah terpakai seluruhnya. Tidak ada sisa untuk bulan ini.`,
          timestamp: 'Bulan ini',
        })
      } else if (b.pct >= 85) {
        list.push({
          id: `budget-warn-${b.category}`,
          type: 'WARNING',
          title: `Mendekati Limit: ${b.category}`,
          message: `Sudah terpakai ${b.pct.toFixed(0)}% (${formatRupiah(b.spent)} dari ${formatRupiah(b.limit_amount)}). Sisa ${formatRupiah(b.remaining)}.`,
          timestamp: 'Bulan ini',
        })
      }
    })

    // 3. Safe to Spend Warning
    if (safeToSpendDaily < 0) {
      list.push({
        // Month in the id so "read" in one month doesn't mute the next one.
        id: `safe-to-spend-negative-${getMonthYearKey(now)}`,
        type: 'DANGER',
        title: 'Anggaran Bulanan Terlampaui',
        message: 'Pengeluaran bulan ini beserta tagihan yang belum dibayar sudah melampaui total pagu anggaran. Disarankan rem pengeluaran non-primer.',
        timestamp: timeStr,
      })
    } else if (budgetExhausted) {
      list.push({
        id: `safe-to-spend-spent-${getMonthYearKey(now)}`,
        type: 'WARNING',
        title: 'Anggaran Bulanan Habis',
        message: 'Pengeluaran bulan ini beserta tagihan yang belum dibayar sudah pas dengan total pagu anggaran. Tidak ada sisa untuk dibelanjakan.',
        timestamp: timeStr,
      })
    }

    // 4. CC Debt
    const ccTotal = accounts
      .filter((a) => isDebtAccountName(a.account_name))
      .reduce((sum, a) => sum + Math.abs(Math.min(a.current_balance, 0)), 0)

    if (ccTotal > 0) {
      list.push({
        id: 'cc-debt-reminder',
        type: 'INFO',
        title: 'Pengingat Tagihan Kartu Kredit',
        message: `Total saldo terutang kartu kredit aktif saat ini: ${formatRupiah(ccTotal)}. Pastikan bayar sebelum tanggal jatuh tempo.`,
        timestamp: timeStr,
      })
    }

    setNotifications(list)

    const unread = list.filter((n) => !readIds.includes(n.id)).length
    onUnreadCountChange?.(unread)
  }, [budgets, accounts, goals, todayFoodExpense, foodDailyLimit, safeToSpendDaily, budgetExhausted, readIds, onUnreadCountChange])

  const handleMarkAllAsRead = () => {
    const allIds = notifications.map((n) => n.id)
    setReadIds(allIds)
    localStorage.setItem(READ_KEY, JSON.stringify(allIds))
    onUnreadCountChange?.(0)
  }

  const handleRequestPermission = async () => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      const perm = await Notification.requestPermission()
      setBrowserPermission(perm)
      if (perm === 'granted') {
        new Notification('RayFin Notifications Aktif! ✨', {
          body: 'Kamu akan menerima peringatan keuangan langsung di perangkat ini.',
          icon: '/icons/icon-192x192.png',
        })
      }
    }
  }

  const unreadCount = notifications.filter((n) => !readIds.includes(n.id)).length

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title="Notifikasi"
      description={unreadCount > 0 ? `${unreadCount} belum dibaca` : 'Semua sudah dibaca'}
    >
      {browserPermission !== 'granted' && (
        <div className="flex items-center justify-between gap-3 border-t border-border py-3">
          <p className="text-sm text-foreground">Aktifkan notifikasi browser</p>
          <Button
            type="button"
            variant="outline"
            onClick={handleRequestPermission}
            className="h-9 shrink-0 shadow-none"
          >
            Izinkan
          </Button>
        </div>
      )}

      {notifications.length === 0 ? (
        <div className="border-t border-border py-10 text-center">
          <p className="text-sm font-semibold text-foreground">Tidak ada peringatan</p>
          <p className="mt-1 text-sm text-muted-foreground">Belum ada peringatan finansial hari ini.</p>
        </div>
      ) : (
        <ul className="divide-y divide-border border-t border-border">
          {notifications.map((n) => {
            const isRead = readIds.includes(n.id)
            const { icon: Icon, className } = TYPE_STYLE[n.type]

            return (
              <li key={n.id} className="flex items-start gap-3 py-3.5">
                <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', className)} aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className={cn('text-sm text-foreground', isRead ? 'font-medium' : 'font-semibold')}>
                    {n.title}
                    {!isRead && (
                      <>
                        <span
                          className="ml-2 inline-block h-2 w-2 rounded-full bg-primary align-middle"
                          aria-hidden="true"
                        />
                        <span className="sr-only"> (belum dibaca)</span>
                      </>
                    )}
                  </p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{n.message}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{n.timestamp}</p>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {unreadCount > 0 && (
        <Button
          type="button"
          variant="outline"
          onClick={handleMarkAllAsRead}
          className="mt-2 h-11 w-full shadow-none"
        >
          Tandai semua dibaca
        </Button>
      )}
    </FormDialog>
  )
}
