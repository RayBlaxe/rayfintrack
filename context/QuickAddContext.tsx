'use client'

import { createContext, useContext } from 'react'

const QuickAddContext = createContext<(() => void) | undefined>(undefined)

export const QuickAddProvider = QuickAddContext.Provider

/**
 * Opens the single AddTransactionModal owned by AppShell. Saving there calls
 * triggerRefresh(), so data hooks on the current page refetch by themselves.
 */
export function useQuickAdd(): () => void {
  const openQuickAdd = useContext(QuickAddContext)
  if (!openQuickAdd) throw new Error('useQuickAdd must be used within AppShell')
  return openQuickAdd
}
