'use client'

import type { ReactNode } from 'react'
import { AlertTriangle, RotateCcw, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

export function ErrorBanner({
  message,
  onRetry,
  title = 'Gagal memuat data',
}: {
  message: string
  onRetry?: () => void
  title?: string
}) {
  return (
    <div
      role="alert"
      className="flex items-center justify-between gap-3 rounded-xl border border-expense/30 bg-expense/5 px-4 py-3"
    >
      <div className="flex min-w-0 items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-expense" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground">{title}</p>
          <p className="break-words text-xs text-muted-foreground">{message}</p>
        </div>
      </div>
      {onRetry && (
        <Button type="button" variant="outline" onClick={onRetry} className="shrink-0 rounded-lg px-3 shadow-none">
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Coba lagi</span>
        </Button>
      )}
    </div>
  )
}

/** Empty state body. Bring your own card so it never nests one. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon
  title: string
  description?: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-col items-center px-4 py-10 text-center', className)}>
      <Icon className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
      <p className="mt-3 text-sm font-semibold text-foreground">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

const CARD = 'rounded-xl border border-border bg-card'
const CARD_PADDED = `${CARD} p-4 md:p-5`
/** Skeleton bars on the dark hero surface. */
const HERO_BAR = 'bg-hero-foreground/15'

function HeroSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn('rounded-xl bg-hero p-4 md:p-5', className)}>
      <Skeleton className={cn('h-4 w-44', HERO_BAR)} />
      <Skeleton className={cn('mt-3 h-10 w-56', HERO_BAR)} />
      <Skeleton className={cn('mt-3 h-4 w-64 max-w-full', HERO_BAR)} />
      <div className="mt-6 grid grid-cols-3 gap-4 border-t border-hero-foreground/15 pt-4">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className={cn('h-9', HERO_BAR)} />
        ))}
      </div>
    </div>
  )
}

function MeterRowsSkeleton({ rows }: { rows: number }) {
  return (
    <div className="mt-5 space-y-5">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="space-y-2">
          <div className="flex justify-between">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-4 w-20" />
          </div>
          <Skeleton className="h-1.5 w-full" />
        </div>
      ))}
    </div>
  )
}

function ListRowsSkeleton({ rows }: { rows: number }) {
  return (
    <div className="divide-y divide-border">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3 md:px-5">
          <Skeleton className="h-9 w-9 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Skeleton className="h-4 w-40 max-w-full" />
            <Skeleton className="h-3 w-28" />
          </div>
          <Skeleton className="h-4 w-20 shrink-0" />
        </div>
      ))}
    </div>
  )
}

/** Full dashboard placeholder; mirrors the grid in app/page.tsx. */
export function DashboardSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12" aria-busy="true" aria-label="Memuat dashboard">
      <HeroSkeleton className="lg:col-span-7" />
      <div className={cn(CARD_PADDED, 'lg:col-span-5')}>
        <Skeleton className="h-5 w-36" />
        <MeterRowsSkeleton rows={2} />
      </div>
      <div className={cn(CARD_PADDED, 'lg:col-span-7')}>
        <Skeleton className="h-5 w-40" />
        <MeterRowsSkeleton rows={3} />
      </div>
      <div className={cn(CARD, 'lg:col-span-5')}>
        <div className="px-4 pb-3 pt-4 md:px-5 md:pt-5">
          <Skeleton className="h-5 w-36" />
        </div>
        <ListRowsSkeleton rows={3} />
      </div>
    </div>
  )
}

/** Skeleton rows for lists of transactions, bills and the like. */
export function ListSkeleton({ rows = 6, label = 'Memuat transaksi' }: { rows?: number; label?: string }) {
  return (
    <div aria-busy="true" aria-label={label} className={cn(CARD, 'overflow-hidden')}>
      <div className="flex items-center justify-between border-b border-border px-4 py-4 md:px-5">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-4 w-20" />
      </div>
      <ListRowsSkeleton rows={rows} />
    </div>
  )
}

/** Body of the profile summary card: the stats and the health score row. Brings no card of its own. */
export function ProfileStatsSkeleton() {
  return (
    <div className="divide-y divide-border" aria-busy="true" aria-label="Memuat ringkasan keuangan">
      <div className="grid grid-cols-2 gap-5 px-4 py-4 md:grid-cols-4 md:px-5">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="space-y-1.5">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-6 w-20" />
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between gap-3 px-4 py-4 md:px-5">
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-44" />
          <Skeleton className="h-3.5 w-24" />
        </div>
        <Skeleton className="h-6 w-14" />
      </div>
    </div>
  )
}

function SectionSkeleton({ rows }: { rows: number }) {
  return (
    <div className={cn(CARD, 'overflow-hidden')}>
      <div className="border-b border-border px-4 py-4 md:px-5">
        <Skeleton className="h-5 w-32" />
      </div>
      <ListRowsSkeleton rows={rows} />
    </div>
  )
}

/** Skeleton for the bills page: summary hero and one group of rows. */
export function BillsSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Memuat tagihan">
      <HeroSkeleton />
      <SectionSkeleton rows={4} />
    </div>
  )
}

/** Skeleton for the wallets page; mirrors the grid in app/wallets/page.tsx. */
export function WalletsSkeleton() {
  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12" aria-busy="true" aria-label="Memuat dompet">
      <div className="flex min-w-0 flex-col gap-6 lg:col-span-7">
        <HeroSkeleton />
        <SectionSkeleton rows={4} />
      </div>
      <div className="flex min-w-0 flex-col gap-6 lg:col-span-5">
        <SectionSkeleton rows={2} />
        <SectionSkeleton rows={3} />
      </div>
    </div>
  )
}
