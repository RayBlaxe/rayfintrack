'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { fetchExpenseTotalsByMonth } from '@/lib/queries'
import { subscribeToRefresh } from '@/lib/realtimeEvents'
import { getStartOfMonth, getEndOfMonth } from '@/lib/formatters'

export interface HistoricalExpenseSummary {
  /** Number of complete past months that had at least one expense. */
  monthsWithData: number
  /** Average monthly expense across months that had data (0 when none). */
  avgMonthlyExpense: number
  /** True only when at least one complete past month has real expense data. */
  hasHistory: boolean
  loading: boolean
  error: string | null
  monthsBack: number
  refetch: () => Promise<void>
}

/**
 * Average monthly expense computed from the last N *complete* calendar months
 * (the current, still-partial month is excluded). Runway figures must use this
 * rather than the partial current-month spend.
 */
export function useHistoricalMonthlyExpense(monthsBack = 3): HistoricalExpenseSummary {
  const [totals, setTotals] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const range = useMemo(() => {
    const now = new Date()
    const first = new Date(now.getFullYear(), now.getMonth() - monthsBack, 1)
    const last = new Date(now.getFullYear(), now.getMonth(), 0) // last day of previous month
    return { start: getStartOfMonth(first), end: getEndOfMonth(last) }
  }, [monthsBack])

  const load = useCallback(async () => {
    try {
      setError(null)
      const data = await fetchExpenseTotalsByMonth(range.start, range.end)
      setTotals(data)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat riwayat pengeluaran')
    } finally {
      setLoading(false)
    }
  }, [range.start, range.end])

  useEffect(() => {
    load()
    const unsub = subscribeToRefresh(load, ['transactions'])
    return unsub
  }, [load])

  const summary = useMemo(() => {
    const months = Object.values(totals).filter((v) => v > 0)
    const monthsWithData = months.length
    const avgMonthlyExpense =
      monthsWithData > 0 ? months.reduce((s, v) => s + v, 0) / monthsWithData : 0
    return {
      monthsWithData,
      avgMonthlyExpense,
      hasHistory: monthsWithData >= 1 && avgMonthlyExpense > 0,
    }
  }, [totals])

  return { ...summary, loading, error, monthsBack, refetch: load }
}
