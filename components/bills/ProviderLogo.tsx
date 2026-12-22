'use client'

import { useState } from 'react'
import { cn } from '@/lib/utils'

interface ProviderLogoProps {
  provider: string
  label?: string
  className?: string
  size?: 'sm' | 'md' | 'lg'
}

const SIZE_MAP: Record<NonNullable<ProviderLogoProps['size']>, { box: string; text: string }> = {
  sm: { box: 'h-9 w-9 rounded-lg', text: 'text-xs' },
  md: { box: 'h-11 w-11 rounded-lg', text: 'text-sm' },
  lg: { box: 'h-12 w-12 rounded-lg', text: 'text-base' },
}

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
        // White in both themes: several brand marks are black or dark blue
        className={cn(
          'inline-flex shrink-0 select-none items-center justify-center overflow-hidden border border-border bg-white p-1.5',
          sizeToken.box,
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
        'inline-flex shrink-0 select-none items-center justify-center overflow-hidden border border-border bg-surface-2 font-semibold text-muted-foreground',
        sizeToken.box,
        sizeToken.text,
        className
      )}
    >
      <span aria-hidden="true">{monogram}</span>
    </div>
  )
}
