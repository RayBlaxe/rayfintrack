'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { BudgetWithSpending } from '@/types'
import { fetchBudgets, fetchCategorySpending } from '@/lib/queries'
import { subscribeToRefresh } from '@/lib/realtimeEvents'
import { friendlyTransactionError } from '@/lib/errorMessages'
import { getMonthYearKey, getStartOfMonth, getEndOfMonth } from '@/lib/formatters'

export function useBudgets(date: Date) {
  const [budgets, setBudgets] = useState<BudgetWithSpending[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // Month the current `budgets` belong to. `loading` only covers the first
  // fetch, so after a month change this tells consumers the rows are still old.
  const [loadedMonth, setLoadedMonth] = useState<string | null>(null)
  const latestRequest = useRef(0)

  const load = useCallback(async () => {
    const request = ++latestRequest.current
    const isStale = () => request !== latestRequest.current
    const monthYear = getMonthYearKey(date)
    try {
      setError(null)
      const startDate = getStartOfMonth(date)
      const endDate = getEndOfMonth(date)

      const [rawBudgets, spending] = await Promise.all([
        fetchBudgets(monthYear),
        fetchCategorySpending(startDate, endDate),
      ])
      // A slower response for a previously selected month must not win.
      if (isStale()) return

      const enriched: BudgetWithSpending[] = rawBudgets.map((b) => {
        const spent = spending[b.category] ?? 0
        // In cents, so a summed float can't turn "exactly at the limit" into over it.
        const remaining = Math.round((b.limit_amount - spent) * 100) / 100
        const pct = b.limit_amount > 0 ? (spent / b.limit_amount) * 100 : 0
        return { ...b, spent, remaining, pct }
      })

      setBudgets(enriched.sort((a, b) => b.pct - a.pct))
      setLoadedMonth(monthYear)
    } catch (e) {
      if (isStale()) return
      setError(friendlyTransactionError(e, 'Anggaran gagal dimuat.'))
    } finally {
      if (!isStale()) setLoading(false)
    }
  }, [date])

  useEffect(() => {
    load()
    const unsub = subscribeToRefresh(load, ['budgets'])
    return unsub
  }, [load])

  /** True until the requested month has loaded, so it stays true after an error; check `error` first. */
  const monthPending = loading || loadedMonth !== getMonthYearKey(date)

  return { budgets, loading, monthPending, error, refetch: load }
}
