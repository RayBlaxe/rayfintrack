'use client'

import React, { useState } from 'react'
import { cn } from '@/lib/utils'

interface ProviderLogoProps {
  provider: string
  label?: string
  className?: string
  size?: 'sm' | 'md' | 'lg'
}

const SIZE_MAP: Record<NonNullable<ProviderLogoProps['size']>, { box: string; text: string }> = {
  sm: { box: 'w-8 h-8 rounded-xl', text: 'text-[11px]' },
  md: { box: 'w-11 h-11 rounded-[14px]', text: 'text-xs' },
  lg: { box: 'w-12 h-12 rounded-2xl', text: 'text-sm' },
}

const IMAGE_TILE_BASE =
  'bg-[#FAFBFC] dark:bg-[#F3F5F8] ring-1 ring-inset ring-slate-900/[0.08] dark:ring-white/30 shadow-[0_1px_2px_rgba(15,23,42,0.06),0_2px_4px_-1px_rgba(15,23,42,0.04)] dark:shadow-[0_1px_3px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.65)]'

const MONOGRAM_GRADIENTS = [
  'bg-gradient-to-br from-slate-100 to-slate-200/80 text-slate-700 ring-slate-900/10 dark:from-slate-800 dark:to-slate-900 dark:text-slate-200 dark:ring-white/15',
  'bg-gradient-to-br from-sky-50 to-indigo-100/80 text-sky-800 ring-sky-600/15 dark:from-sky-950/90 dark:to-indigo-950/90 dark:text-sky-300 dark:ring-sky-400/20',
  'bg-gradient-to-br from-emerald-50 to-teal-100/80 text-emerald-800 ring-emerald-600/15 dark:from-emerald-950/90 dark:to-teal-950/90 dark:text-emerald-300 dark:ring-emerald-400/20',
  'bg-gradient-to-br from-amber-50 to-orange-100/80 text-amber-800 ring-amber-600/15 dark:from-amber-950/90 dark:to-orange-950/90 dark:text-amber-300 dark:ring-amber-400/20',
  'bg-gradient-to-br from-violet-50 to-purple-100/80 text-violet-800 ring-violet-600/15 dark:from-violet-950/90 dark:to-purple-950/90 dark:text-violet-300 dark:ring-violet-400/20',
  'bg-gradient-to-br from-rose-50 to-pink-100/80 text-rose-800 ring-rose-600/15 dark:from-rose-950/90 dark:to-pink-950/90 dark:text-rose-300 dark:ring-rose-400/20',
] as const

function resolveProviderLogo(provider: string): string | null {
  const norm = (provider || '').toUpperCase().trim()
  if (!norm) return null

  if (norm.includes('PLN') || norm.includes('LISTRIK')) return '/logos/pln.svg'
  if (norm.includes('INDIHOME') || (norm.includes('TELKOM') && !norm.includes('TELKOMSEL'))) {
    return '/logos/indihome.svg'
  }
  if (norm.includes('TELKOMSEL') || norm.includes('HALO') || norm.includes('SIMPATI')) {
    return '/logos/telkomsel.svg'
  }
  if (norm.includes('NETFLIX')) return '/logos/netflix.svg'
  if (norm.includes('SPOTIFY')) return '/logos/spotify.svg'
  if (norm.includes('YOUTUBE')) return '/logos/youtube.svg'
  if (norm.includes('APPLE') || norm.includes('ICLOUD')) return '/logos/apple.svg'
  if (norm.includes('BPJS')) return '/logos/bpjs.svg'
  if (norm.includes('SHOPEE') || norm.includes('SPAYLATER')) return '/logos/shopee.svg'
  if (norm.includes('GOPAY') || norm.includes('GOPAYLATER')) return '/logos/gopay.svg'
  if (norm.includes('DANA')) return '/logos/dana.svg'
  if (norm.includes('OVO')) return '/logos/ovo.svg'
  if (norm.includes('BCA')) return '/logos/bca.svg'
  if (norm.includes('BNI')) return '/logos/bni.svg'
  if (norm.includes('BRI')) return '/logos/bri.svg'
  if (norm.includes('MANDIRI')) return '/logos/mandiri.svg'
  if (norm.includes('CIMB') || norm.includes('OCTO')) return '/logos/cimb.svg'
  if (norm.includes('BSI')) return '/logos/bsi.svg'
  if (norm.includes('SEABANK')) return '/logos/seabank.svg'
  if (norm.includes('JAGO')) return '/logos/jago.svg'
  if (norm.includes('VISA')) return '/logos/visa.svg'
  if (norm.includes('MASTER')) return '/logos/mastercard.svg'

  return null
}

function getMonogram(value: string): string {
  const cleaned = (value || '')
    .toUpperCase()
    .replace(/[^A-Z0-9\s_-]/g, ' ')
    .trim()
  if (!cleaned) return 'TG'

  const tokens = cleaned.split(/[\s_-]+/).filter(Boolean)
  if (tokens.length >= 2) {
    return `${tokens[0][0]}${tokens[1][0]}`
  }
  return tokens[0].slice(0, 2)
}

function getMonogramPalette(value: string): string {
  const norm = (value || '').toUpperCase().trim()
  let hash = 0
  for (let i = 0; i < norm.length; i += 1) {
    hash = (hash * 31 + norm.charCodeAt(i)) >>> 0
  }
  return MONOGRAM_GRADIENTS[hash % MONOGRAM_GRADIENTS.length]
}

export function ProviderLogo({
  provider,
  label,
  className = '',
  size = 'md',
}: ProviderLogoProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const sizeToken = SIZE_MAP[size]
  const resolvedSrc = resolveProviderLogo(provider)
  const displayName = label || provider || 'Tagihan'

  if (resolvedSrc && failedSrc !== resolvedSrc) {
    return (
      <div
        className={cn(
          'relative inline-flex shrink-0 items-center justify-center overflow-hidden p-[11%] select-none',
          sizeToken.box,
          IMAGE_TILE_BASE,
          className
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={resolvedSrc}
          alt={displayName}
          loading="lazy"
          draggable={false}
          onError={() => setFailedSrc(resolvedSrc)}
          className="h-full w-full object-contain select-none"
        />
      </div>
    )
  }

  const monogram = getMonogram(provider || displayName)
  return (
    <div
      role="img"
      aria-label={displayName}
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden ring-1 ring-inset font-bold tracking-tight select-none',
        'shadow-[0_1px_2px_rgba(15,23,42,0.05)] dark:shadow-[0_1px_3px_rgba(0,0,0,0.3)]',
        sizeToken.box,
        sizeToken.text,
        getMonogramPalette(provider || displayName),
        className
      )}
    >
      <span aria-hidden="true">{monogram}</span>
    </div>
  )
}
