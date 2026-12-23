'use client'

import React, { useState, type CSSProperties } from 'react'
import { Banknote, CreditCard, TrendingUp, Ticket } from 'lucide-react'
import { getBankTheme } from '@/lib/bankThemes'
import { cn } from '@/lib/utils'

interface BankLogoProps {
  name: string
  className?: string
  size?: 'sm' | 'md' | 'lg' | 'xl'
  /**
   * `brand` is the 40px tile in the brand color used by wallet rows; `card`
   * draws it as a small payment card. Both ignore `size`.
   */
  variant?: 'plain' | 'brand' | 'card'
}

type IconVariant = 'cash' | 'investment' | 'card' | 'voucher'

/** Logo files are tried in order; the icon or monogram shows when none of them loads. */
interface LogoResolution {
  sources: string[]
  icon?: IconVariant
}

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

// Both read `--brand`; mixing with the theme tokens keeps them legible in light and dark.
const BRAND_TILE =
  'bg-[color-mix(in_srgb,var(--brand)_14%,var(--card))] text-[color:color-mix(in_srgb,var(--brand)_60%,var(--foreground))] ring-[color:color-mix(in_srgb,var(--brand)_35%,transparent)]'
const CARD_TILE =
  'bg-[linear-gradient(135deg,var(--brand),color-mix(in_srgb,var(--brand)_45%,black))] text-white ring-white/20 shadow-sm'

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

  const image = (...files: string[]) => ({
    sources: files.map((file) => `/logos/${file.includes('.') ? file : `${file}.svg`}`),
  })

  if (norm.includes('BCA')) return image('bca')
  if (norm.includes('SEABANK') || norm.includes('SEA')) return image('seabank')
  if (norm.includes('MANDIRI')) return image('mandiri')
  if (norm.includes('BNI')) return image('bni')
  if (norm.includes('BRI')) return image('bri')
  if (norm.includes('JAGO')) return image('jago')
  if (norm.includes('CIMB') || norm.includes('OCTO')) return image('cimb')
  if (norm.includes('BSI') || norm.includes('SYARIAH INDONESIA')) return image('bsi')
  if (norm.includes('GOPAY') || norm.includes('GO-PAY')) return image('gopay')
  if (norm.includes('PAYLATER')) return { ...image('spaylater.png'), icon: 'card' }
  if (norm.includes('SHOPEEPAY') || norm.includes('SHOPEE')) return image('shopee')
  if (norm.includes('DANA')) return image('dana')
  if (norm.includes('OVO')) return image('ovo')

  if (norm.includes('CASH') || norm.includes('TUNAI') || norm.includes('DOMPET')) {
    return { sources: [], icon: 'cash' }
  }

  if (norm.includes('STOCKBIT') || norm.includes('RDN')) return { ...image('stockbit.png'), icon: 'investment' }
  if (norm.includes('INVESTASI') || norm.includes('BIBIT')) return { sources: [], icon: 'investment' }

  if (norm.includes('VOUCHER')) return { ...image('voucher-map.png'), icon: 'voucher' }

  if (norm.includes('HONEST')) return { ...image('honest.png', 'mastercard'), icon: 'card' }
  if (norm.includes('MEGA')) return { ...image('mega-syariah.png'), icon: 'card' }
  if (norm.includes('VISA')) return image('visa')
  if (norm.includes('MASTER')) return image('mastercard')

  if (
    norm.includes('CARD') ||
    norm.includes('CREDIT') ||
    norm.includes('KREDIT') ||
    norm.includes('KARTU') ||
    norm.includes('CICILAN')
  ) {
    return { sources: [], icon: 'card' }
  }

  return { sources: [] }
}

const ICONS: Record<IconVariant, typeof CreditCard> = {
  cash: Banknote,
  investment: TrendingUp,
  card: CreditCard,
  voucher: Ticket,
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

export function BankLogo({ name, className = '', size = 'md', variant = 'plain' }: BankLogoProps) {
  const [failed, setFailed] = useState<string[]>([])
  const sizeToken = SIZE_MAP[size]
  const { sources, icon } = resolveLogo(name)
  const src = sources.find((source) => !failed.includes(source))
  const displayName = name || 'Akun'
  const Icon = icon ? ICONS[icon] : null

  // Empty alt: a missing file must not flash alt text before the fallback takes over.
  const image = src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={src}
      src={src}
      alt=""
      loading="lazy"
      draggable={false}
      onError={() => setFailed((prev) => [...prev, src])}
      className="h-full w-full object-contain select-none"
    />
  ) : null

  if (variant !== 'plain') {
    const card = variant === 'card'
    return (
      <div
        role="img"
        aria-label={displayName}
        style={{ '--brand': getBankTheme(name).primaryColor } as CSSProperties}
        className={cn(
          'relative inline-flex h-10 w-12 shrink-0 items-center justify-center overflow-hidden rounded-[10px] ring-1 ring-inset select-none',
          card ? CARD_TILE : BRAND_TILE,
          className
        )}
      >
        {card && <span aria-hidden="true" className="absolute left-1.5 top-1.5 h-2 w-2.5 rounded-[2px] bg-amber-200/90" />}
        {image ? (
          // Logos are drawn for light surfaces, so they keep a white plate.
          <span className={cn('flex bg-white', card ? 'absolute bottom-1 right-1 h-4 w-7 rounded p-0.5' : 'h-7 w-10 rounded-md p-1')}>
            {image}
          </span>
        ) : Icon ? (
          <Icon
            className={card ? 'absolute bottom-1.5 right-1.5 h-4 w-4' : 'h-5 w-5'}
            strokeWidth={1.85}
            aria-hidden="true"
          />
        ) : (
          <span aria-hidden="true" className={cn('text-xs font-bold tracking-tight', card && 'absolute bottom-1 right-1.5')}>
            {getMonogram(displayName)}
          </span>
        )}
      </div>
    )
  }

  if (image) {
    return (
      <div
        role="img"
        aria-label={displayName}
        className={cn(
          'relative inline-flex shrink-0 items-center justify-center overflow-hidden select-none',
          sizeToken.imageBox,
          IMAGE_TILE_BASE,
          className
        )}
      >
        {image}
      </div>
    )
  }

  if (Icon) {
    const isCard = icon === 'card'
    const isVoucher = icon === 'voucher'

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
