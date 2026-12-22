'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Transaction } from '@/types'
import { fetchTransactions, fetchRecentTransactions } from '@/lib/queries'
import { subscribeToRefresh } from '@/lib/realtimeEvents'
import { getMonthYearKey, getStartOfMonth, getEndOfMonth } from '@/lib/formatters'

interface UseTransactionsOptions {
  date?: Date
  category?: string
  flowType?: string
  limit?: number
  recent?: boolean // if true, fetch most recent across all months
}

export function useTransactions(options: UseTransactionsOptions = {}) {
  const { date = new Date(), category, flowType, limit = 500, recent = false } = options

  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // Month the current `transactions` belong to. `loading` only covers the first
  // fetch, so after a month change this tells consumers the rows are still old.
  const [loadedMonth, setLoadedMonth] = useState<string | null>(null)
  const latestRequest = useRef(0)
  const monthKey = getMonthYearKey(date)

  const load = useCallback(async () => {
    const request = ++latestRequest.current
    const isStale = () => request !== latestRequest.current
    try {
      setError(null)
      let data: Transaction[]
      if (recent) {
        data = await fetchRecentTransactions(limit)
      } else {
        data = await fetchTransactions(getStartOfMonth(date), getEndOfMonth(date), {
          category,
          flowType,
          limit,
        })
      }
      // A slower response for a previously selected month must not win.
      if (isStale()) return
      setTransactions(data)
    } catch (e) {
      if (isStale()) return
      setError(e instanceof Error ? e.message : 'Failed to load transactions')
    } finally {
      if (!isStale()) {
        setLoadedMonth(getMonthYearKey(date))
        setLoading(false)
      }
    }
  }, [date, category, flowType, limit, recent])

  useEffect(() => {
    load()
    const unsub = subscribeToRefresh(load, ['transactions'])
    return unsub
  }, [load])

  /** True until the rows for the requested month have settled. */
  const monthPending = loading || (!recent && loadedMonth !== monthKey)

  return { transactions, loading, monthPending, error, refetch: load }
}
