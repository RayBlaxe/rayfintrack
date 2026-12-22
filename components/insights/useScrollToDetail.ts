'use client'

import { useCallback, useRef } from 'react'
import { useReducedMotion } from 'framer-motion'

/**
 * Brings a detail panel into view after a selection. `nearest` does nothing when
 * it is already visible, so only stacked (mobile) layouts scroll.
 */
export function useScrollToDetail<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const prefersReducedMotion = useReducedMotion()

  const scrollToDetail = useCallback(() => {
    requestAnimationFrame(() =>
      ref.current?.scrollIntoView({ block: 'nearest', behavior: prefersReducedMotion ? 'auto' : 'smooth' })
    )
  }, [prefersReducedMotion])

  return { ref, scrollToDetail }
}
