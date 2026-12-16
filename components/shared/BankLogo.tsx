'use client'

import React, { useState } from 'react'
import { Banknote, CreditCard, TrendingUp, Ticket } from 'lucide-react'
import { cn } from '@/lib/utils'

interface BankLogoProps {
  name: string
  className?: string
  size?: 'sm' | 'md' | 'lg' | 'xl'
}

type LogoResolution =
  | { kind: 'image'; src: string }
  | { kind: 'icon'; variant: 'cash' | 'investment' | 'card' | 'voucher' }
  | { kind: 'monogram' }

const SIZE_MAP: Record<
  NonNullable<BankLogoProps['size']>,
  { imageBox: string; box: string; icon: string; text: string }
> = {
  sm: { imageBox: 'h-8 w-[54px] rounded-[9px] p-1', box: 'w-9 h-9 rounded-xl', icon: 'w-4 h-4', text: 'text-[11px]' },
  md: { imageBox: 'h-9 w-16 rounded-[10px] p-1.5', box: 'w-11 h-11 rounded-[14px]', icon: 'w-5 h-5', text: 'text-xs' },
  lg: { imageBox: 'h-10 w-20 rounded-xl p-1.5', box: 'w-12 h-12 rounded-2xl', icon: 'w-5 h-5', text: 'text-sm' },
  xl: { imageBox: 'h-12 w-24 rounded-2xl p-2', box: 'w-14 h-14 rounded-[18px]', icon: 'w-6 h-6', text: 'text-base' },
}

const IMAGE_TILE_BASE =
  'bg-[#FAFBFC] dark:bg-[#F3F5F8] ring-1 ring-inset ring-slate-900/[0.08] dark:ring-white/30 shadow-[0_1px_2px_rgba(15,23,42,0.06),0_2px_4px_-1px_rgba(15,23,42,0.04)] dark:shadow-[0_1px_3px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.65)]'

const MONOGRAM_PALETTES = [
  'bg-slate-100 text-slate-700 ring-slate-900/10 dark:bg-slate-800/90 dark:text-slate-200 dark:ring-white/15',
  'bg-sky-50 text-sky-800 ring-sky-600/15 dark:bg-sky-950/80 dark:text-sky-300 dark:ring-sky-400/20',
  'bg-indigo-50 text-indigo-800 ring-indigo-600/15 dark:bg-indigo-950/80 dark:text-indigo-300 dark:ring-indigo-400/20',
  'bg-teal-50 text-teal-800 ring-teal-600/15 dark:bg-teal-950/80 dark:text-teal-300 dark:ring-teal-400/20',
  'bg-amber-50 text-amber-800 ring-amber-600/15 dark:bg-amber-950/80 dark:text-amber-300 dark:ring-amber-400/20',
  'bg-emerald-50 text-emerald-800 ring-emerald-600/15 dark:bg-emerald-950/80 dark:text-emerald-300 dark:ring-emerald-400/20',
] as const

function resolveLogo(name: string): LogoResolution {
  const norm = (name || '').toUpperCase().trim()

  if (norm.includes('BCA')) return { kind: 'image', src: '/logos/bca.svg' }
  if (norm.includes('SEABANK') || norm.includes('SEA')) return { kind: 'image', src: '/logos/seabank.svg' }
  if (norm.includes('MANDIRI')) return { kind: 'image', src: '/logos/mandiri.svg' }
  if (norm.includes('BNI')) return { kind: 'image', src: '/logos/bni.svg' }
  if (norm.includes('BRI')) return { kind: 'image', src: '/logos/bri.svg' }
  if (norm.includes('JAGO')) return { kind: 'image', src: '/logos/jago.svg' }
  if (norm.includes('CIMB') || norm.includes('OCTO')) return { kind: 'image', src: '/logos/cimb.svg' }
  if (norm.includes('BSI') || norm.includes('SYARIAH INDONESIA')) return { kind: 'image', src: '/logos/bsi.svg' }
  if (norm.includes('GOPAY') || norm.includes('GO-PAY')) return { kind: 'image', src: '/logos/gopay.svg' }
  if (norm.includes('PAYLATER') || norm.includes('SPAYLATER')) return { kind: 'icon', variant: 'card' }
  if (norm.includes('SHOPEEPAY') || norm.includes('SHOPEE')) return { kind: 'image', src: '/logos/shopee.svg' }
  if (norm.includes('DANA')) return { kind: 'image', src: '/logos/dana.svg' }
  if (norm.includes('OVO')) return { kind: 'image', src: '/logos/ovo.svg' }

  if (norm.includes('CASH') || norm.includes('TUNAI') || norm.includes('DOMPET')) {
    return { kind: 'icon', variant: 'cash' }
  }

  if (norm.includes('STOCKBIT') || norm.includes('RDN') || norm.includes('INVESTASI') || norm.includes('BIBIT')) {
    return { kind: 'icon', variant: 'investment' }
  }

  if (norm.includes('VOUCHER')) return { kind: 'icon', variant: 'voucher' }

  if (norm.includes('VISA')) return { kind: 'image', src: '/logos/visa.svg' }
  if (norm.includes('MASTER') || norm.includes('HONEST')) return { kind: 'image', src: '/logos/mastercard.svg' }

  if (
    norm.includes('CARD') ||
    norm.includes('CREDIT') ||
    norm.includes('KREDIT') ||
    norm.includes('KARTU') ||
    norm.includes('MEGA') ||
    norm.includes('CICILAN')
  ) {
    return { kind: 'icon', variant: 'card' }
  }

  return { kind: 'monogram' }
}

function getMonogram(name: string): string {
  const cleaned = (name || '')
    .toUpperCase()
    .replace(/[^A-Z0-9\s_-]/g, ' ')
    .trim()
  if (!cleaned) return 'AK'

  const rawTokens = cleaned.split(/[\s_-]+/).filter(Boolean)
  const tokens = rawTokens.length > 1 && rawTokens[0] === 'BANK' ? rawTokens.slice(1) : rawTokens

  if (tokens.length >= 2) {
    return `${tokens[0][0]}${tokens[1][0]}`
  }
  return tokens[0].slice(0, 2)
}

function getPaletteClass(name: string): string {
  const norm = (name || '').toUpperCase().trim()
  let hash = 0
  for (let i = 0; i < norm.length; i += 1) {
    hash = (hash * 31 + norm.charCodeAt(i)) >>> 0
  }
  return MONOGRAM_PALETTES[hash % MONOGRAM_PALETTES.length]
}

export function BankLogo({ name, className = '', size = 'md' }: BankLogoProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const sizeToken = SIZE_MAP[size]
  const resolved = resolveLogo(name)
  const displayName = name || 'Akun'

  if (resolved.kind === 'image' && failedSrc !== resolved.src) {
    return (
      <div
        className={cn(
          'relative inline-flex shrink-0 items-center justify-center overflow-hidden select-none',
          sizeToken.imageBox,
          IMAGE_TILE_BASE,
          className
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={resolved.src}
          alt={displayName}
          loading="lazy"
          draggable={false}
          onError={() => setFailedSrc(resolved.src)}
          className="h-full w-full object-contain select-none"
        />
      </div>
    )
  }

  if (resolved.kind === 'icon') {
    const isCard = resolved.variant === 'card'
    const isVoucher = resolved.variant === 'voucher'
    const Icon =
      resolved.variant === 'cash'
        ? Banknote
        : resolved.variant === 'investment'
          ? TrendingUp
          : resolved.variant === 'voucher'
            ? Ticket
            : CreditCard

    return (
      <div
        role="img"
        aria-label={displayName}
        className={cn(
          'inline-flex shrink-0 items-center justify-center overflow-hidden ring-1 ring-inset select-none',
          'shadow-[0_1px_2px_rgba(15,23,42,0.06)] dark:shadow-[0_1px_3px_rgba(0,0,0,0.35)]',
          sizeToken.box,
          isCard
            ? 'bg-gradient-to-br from-slate-800 to-slate-950 text-slate-200 ring-white/15'
            : isVoucher
              ? 'bg-rose-50 text-rose-600 ring-rose-600/15 dark:bg-rose-950/75 dark:text-rose-300 dark:ring-rose-400/20'
              : 'bg-emerald-50 text-emerald-700 ring-emerald-600/15 dark:bg-emerald-950/75 dark:text-emerald-300 dark:ring-emerald-400/20',
          className
        )}
      >
        <Icon className={sizeToken.icon} strokeWidth={1.85} aria-hidden="true" />
      </div>
    )
  }

  const monogram = getMonogram(displayName)
  return (
    <div
      role="img"
      aria-label={displayName}
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden ring-1 ring-inset font-bold tracking-tight select-none',
        'shadow-[0_1px_2px_rgba(15,23,42,0.05)] dark:shadow-[0_1px_3px_rgba(0,0,0,0.3)]',
        sizeToken.box,
        sizeToken.text,
        getPaletteClass(displayName),
        className
      )}
    >
      <span aria-hidden="true">{monogram}</span>
    </div>
  )
}
