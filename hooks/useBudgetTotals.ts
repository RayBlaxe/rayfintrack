'use client'

import { useCallback, useEffect, useState } from 'react'
import { fetchBudgetTotalsByMonth } from '@/lib/queries'
import { subscribeToRefresh } from '@/lib/realtimeEvents'
import { friendlyTransactionError } from '@/lib/errorMessages'

/** Total budget per month (YYYY-MM). `months` must be memoized. */
export function useBudgetTotals(months: string[]) {
  const [totals, setTotals] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      setTotals(await fetchBudgetTotalsByMonth(months))
      setError(null)
    } catch (e) {
      setError(friendlyTransactionError(e, 'Anggaran gagal dimuat.'))
    } finally {
      setLoading(false)
    }
  }, [months])

  useEffect(() => {
    load()
    return subscribeToRefresh(load, ['budgets'])
  }, [load])

  return { totals, loading, error, refetch: load }
}
