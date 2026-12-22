'use client'

import { useCallback, useEffect, useState } from 'react'
import { differenceInCalendarDays, parseISO, startOfDay } from 'date-fns'
import { BillCycle, BillPayment, BillWithMeta, RecurringBill } from '@/types'
import { friendlyTransactionError } from '@/lib/errorMessages'
import { fetchBillPayments, fetchRecurringBills } from '@/lib/queries'
import { subscribeToRefresh } from '@/lib/realtimeEvents'

export function computeMonthlyEquivalent(amount: number, cycle: BillCycle): number {
  const numericAmount = Number(amount)
  switch (cycle) {
    case 'WEEKLY':
      return numericAmount * 4.33
    case 'MONTHLY':
      return numericAmount
    case 'QUARTERLY':
      return numericAmount / 3
    case 'SEMIANNUAL':
      return numericAmount / 6
    case 'YEARLY':
      return numericAmount / 12
    case 'ONE_TIME':
      return numericAmount
  }
}

export function enrichBillWithMeta(bill: RecurringBill, today: Date = startOfDay(new Date())): BillWithMeta {
  const normalizedToday = startOfDay(today)
  const dueDate = startOfDay(parseISO(bill.due_date.slice(0, 10)))
  const daysUntilDue = differenceInCalendarDays(dueDate, normalizedToday)
  const isActive = bill.status === 'ACTIVE'
  const isOverdue = isActive && daysUntilDue < 0
  const isDueSoon =
    isActive && daysUntilDue >= 0 && daysUntilDue <= bill.reminder_days_before

  return {
    ...bill,
    amount: Number(bill.amount),
    last_paid_amount:
      bill.last_paid_amount !== null && bill.last_paid_amount !== undefined
        ? Number(bill.last_paid_amount)
        : null,
    daysUntilDue,
    isOverdue,
    isDueSoon,
    monthlyEquivalent: computeMonthlyEquivalent(bill.amount, bill.cycle),
  }
}

export function useRecurringBills() {
  const [bills, setBills] = useState<BillWithMeta[]>([])
  const [payments, setPayments] = useState<BillPayment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      setError(null)
      const [rawBills, rawPayments] = await Promise.all([
        fetchRecurringBills(),
        fetchBillPayments(),
      ])
      const today = startOfDay(new Date())
      setBills(rawBills.map((bill) => enrichBillWithMeta(bill, today)))
      setPayments(
        rawPayments.map((payment) => ({
          ...payment,
          amount: Number(payment.amount),
        }))
      )
    } catch (e) {
      setError(friendlyTransactionError(e, 'Tagihan gagal dimuat.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
    const unsub = subscribeToRefresh(load, ['bills', 'transactions'])
    return unsub
  }, [load])

  return { bills, payments, loading, error, refetch: load }
}
