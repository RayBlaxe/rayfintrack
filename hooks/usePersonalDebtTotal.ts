'use client'

import { useEffect, useState } from 'react'
import { PersonalLiability } from '@/types'
import { useAuth } from '@/context/AuthContext'
import { fetchPersonalLiabilities, getPersonalLiabilities } from '@/lib/liabilities'

function sumActive(list: PersonalLiability[]): number {
  return list
    .filter((l) => l.status === 'ACTIVE')
    .reduce((s, l) => s + l.remaining_amount, 0)
}

/**
 * Total active personal debt for the health score. Shows the device cache
 * first, then the cloud value: the cache is empty after every logout, so
 * relying on it alone would score the user as debt-free after each login.
 */
export function usePersonalDebtTotal(): number {
  const { user } = useAuth()
  const userId = user?.id
  const [total, setTotal] = useState(0)

  useEffect(() => {
    if (!userId) {
      setTotal(0)
      return
    }
    let active = true
    setTotal(sumActive(getPersonalLiabilities(userId)))
    fetchPersonalLiabilities().then((list) => {
      if (active) setTotal(sumActive(list))
    })
    return () => {
      active = false
    }
  }, [userId])

  return total
}
