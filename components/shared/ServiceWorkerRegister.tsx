'use client'

import { useEffect } from 'react'

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      // updateViaCache: 'none' ensures the browser always revalidates sw.js,
      // so a new deploy is picked up instead of running a stale worker.
      navigator.serviceWorker
        .register('/sw.js', { scope: '/', updateViaCache: 'none' })
        .then((reg) => {
          if (process.env.NODE_ENV !== 'production') {
            console.log('[PWA] Service Worker registered with scope:', reg.scope)
          }
          // Check for an updated worker whenever the app regains focus.
          const checkUpdate = () => reg.update().catch(() => {})
          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') checkUpdate()
          })
          window.addEventListener('online', checkUpdate)
        })
        .catch((err) => {
          console.warn('[PWA] Service Worker registration warning:', err)
        })
    }
  }, [])

  return null
}
