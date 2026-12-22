'use client'

import React, { useEffect, useState } from 'react'
import { Download, Share, X } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const DISMISSED_KEY = 'rayfin_install_banner_dismissed'

function readDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISSED_KEY) === '1'
  } catch {
    return false
  }
}

export function InstallPromptBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [isIOS, setIsIOS] = useState(false)
  const [isStandalone, setIsStandalone] = useState(false)
  const [isInsecureOrigin, setIsInsecureOrigin] = useState(false)
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    setDismissed(readDismissed())

    // 1. Check if running in standalone PWA mode
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true
    setIsStandalone(standalone)

    // 2. Detect iOS Safari
    const ua = window.navigator.userAgent.toLowerCase()
    const ios = /iphone|ipad|ipod/.test(ua)
    setIsIOS(ios)

    // 3. Detect insecure non-localhost context (e.g. http://192.168.x.x:3000)
    const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    if (!window.isSecureContext && !isLocalhost) {
      setIsInsecureOrigin(true)
    }

    // 4. Catch beforeinstallprompt on Chrome / Android
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
  }, [])

  if (isStandalone || dismissed) return null
  if (!deferredPrompt && !isIOS && !isInsecureOrigin) return null

  const handleInstallClick = async () => {
    if (!deferredPrompt) return
    await deferredPrompt.prompt()
    const { outcome } = await deferredPrompt.userChoice
    if (outcome === 'accepted') {
      setDeferredPrompt(null)
    }
  }

  const handleDismiss = () => {
    setDismissed(true)
    try {
      localStorage.setItem(DISMISSED_KEY, '1')
    } catch {
      // Storage blocked: the banner stays hidden for this visit only.
    }
  }

  return (
    <div
      role="region"
      aria-label="Instal aplikasi"
      className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-border bg-card py-2 pl-4 pr-2 text-sm text-foreground animate-overlay-in"
    >
      <div className="min-w-0 flex-1">
        {isInsecureOrigin ? (
          <p>
            Instalasi aplikasi memerlukan <span className="font-semibold">HTTPS</span>. Gunakan tunnel HTTPS atau buka
            di Chrome Desktop pada <code className="rounded bg-surface-2 px-1 py-0.5">localhost:3000</code>.
          </p>
        ) : isIOS ? (
          <p>
            Instal RayFin di iOS: ketuk tombol{' '}
            <Share className="inline h-4 w-4 align-text-bottom text-primary" aria-hidden="true" />{' '}
            <span className="font-semibold">Bagikan</span> lalu pilih{' '}
            <span className="font-semibold">&quot;Tambah ke Layar Utama&quot;</span>.
          </p>
        ) : (
          <p>Instal aplikasi RayFin di HP untuk akses cepat & pengalaman layar penuh.</p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {deferredPrompt && (
          <Button type="button" onClick={handleInstallClick} className="rounded-lg px-3 shadow-none">
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Instal</span>
          </Button>
        )}
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Tutup dan jangan tampilkan lagi"
          className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
