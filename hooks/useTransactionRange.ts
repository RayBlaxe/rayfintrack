'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Transaction } from '@/types'
import { fetchTransactions } from '@/lib/queries'
import { subscribeToRefresh } from '@/lib/realtimeEvents'
import { friendlyTransactionError } from '@/lib/errorMessages'
import type { DateRange } from '@/lib/insights'

/** Safety cap. fetchTransactions pages through it 1000 rows at a time. */
const MAX_ROWS = 20000

/**
 * All transactions in a date range, across months. `range` must be memoized.
 * With `enabled: false` nothing is fetched and rows loaded earlier are kept.
 */
export function useTransactionRange(range: DateRange, enabled = true) {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const latestRequest = useRef(0)

  const load = useCallback(async () => {
    const request = ++latestRequest.current
    const isStale = () => request !== latestRequest.current
    try {
      const data = await fetchTransactions(range.start, range.end, { limit: MAX_ROWS })
      if (isStale()) return
      setTransactions(data)
      setLoaded(true)
      setError(null)
    } catch (e) {
      if (!isStale()) setError(friendlyTransactionError(e, 'Transaksi gagal dimuat.'))
    }
  }, [range])

  useEffect(() => {
    if (!enabled) return
    load()
    return subscribeToRefresh(load, ['transactions'])
  }, [load, enabled])

  return {
    transactions,
    /** True once the range has been fetched, even if a later refresh failed. */
    loaded,
    /** Waiting for the first result. */
    pending: enabled && !loaded && !error,
    error: enabled ? error : null,
    refetch: load,
  }
}
