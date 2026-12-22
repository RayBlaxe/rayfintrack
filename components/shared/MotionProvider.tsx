'use client'

import { MotionConfig } from 'framer-motion'

/**
 * Makes every framer-motion component follow the OS "reduce motion" setting
 * (transform/layout animations are skipped). CSS animations are handled by the
 * matching media query in app/globals.css.
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>
}
