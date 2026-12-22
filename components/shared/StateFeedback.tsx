'use client'

import { AlertTriangle, RotateCcw } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'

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
      className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 px-4 py-3"
    >
      <div className="flex items-start gap-2 min-w-0">
        <AlertTriangle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
        <div className="min-w-0">
          <p className="text-xs font-bold text-rose-700 dark:text-rose-300">{title}</p>
          <p className="text-[11px] text-rose-600/80 dark:text-rose-400/80 break-words">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shrink-0 transition-colors active:scale-95"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Coba Lagi</span>
        </button>
      )}
    </div>
  )
}

/** Full dashboard placeholder shown while initial data loads. */
export function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-busy="true" aria-label="Memuat dashboard">
      {/* Hero */}
      <div className="mx-5 rounded-3xl p-6 hero-gradient">
        <Skeleton className="h-3 w-28 bg-white/20 mb-4" />
        <Skeleton className="h-4 w-40 bg-white/15 mb-2" />
        <Skeleton className="h-9 w-56 bg-white/20 mb-5" />
        <div className="flex gap-4">
          <Skeleton className="h-9 w-28 bg-white/15" />
          <Skeleton className="h-9 w-28 bg-white/15" />
        </div>
      </div>

      {/* Daily budget card */}
      <div className="px-5">
        <div className="bg-white dark:bg-[#111827] rounded-3xl p-5 border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <Skeleton className="h-4 w-44" />
            <Skeleton className="h-6 w-14 rounded-xl" />
          </div>
          <Skeleton className="h-16 w-full rounded-2xl" />
          <Skeleton className="h-16 w-full rounded-2xl" />
        </div>
      </div>

      {/* 50/30/20 card */}
      <div className="px-5">
        <div className="bg-white dark:bg-[#111827] rounded-3xl p-5 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-4 w-20" />
          </div>
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-1.5">
              <div className="flex justify-between">
                <Skeleton className="h-3.5 w-28" />
                <Skeleton className="h-3.5 w-20" />
              </div>
              <Skeleton className="h-2 w-full" />
            </div>
          ))}
        </div>
      </div>

      {/* Recent transactions */}
      <div className="px-5">
        <div className="bg-white dark:bg-[#111827] rounded-3xl p-5 border border-slate-200 dark:border-slate-800 space-y-1">
          <Skeleton className="h-4 w-36 mb-2" />
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-3 py-3">
              <Skeleton className="h-10 w-10 rounded-2xl" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3.5 w-36" />
                <Skeleton className="h-3 w-24" />
              </div>
              <Skeleton className="h-3.5 w-20" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/** Skeleton rows for transaction lists. */
export function ListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div
      aria-busy="true"
      aria-label="Memuat transaksi"
      className="bg-white dark:bg-[#111827] rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-3 w-20" />
      </div>
      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-3 sm:gap-4 px-4 sm:px-5 py-3.5">
            <Skeleton className="h-10 w-10 rounded-2xl shrink-0" />
            <div className="flex-1 space-y-1.5 min-w-0">
              <Skeleton className="h-3.5 w-40 max-w-full" />
              <Skeleton className="h-3 w-28" />
            </div>
            <Skeleton className="h-3.5 w-20 shrink-0" />
          </div>
        ))}
      </div>
    </div>
  )
}

/** Skeleton for the profile health score card + stats grid. */
export function ProfileStatsSkeleton() {
  return (
    <div className="flex flex-col gap-5 px-5" aria-busy="true" aria-label="Memuat ringkasan profil">
      <div className="bg-card rounded-3xl p-5 border border-border flex items-center gap-4">
        <Skeleton className="h-[76px] w-[76px] rounded-full shrink-0" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-3 w-36" />
          <Skeleton className="h-5 w-24 rounded-full" />
          <Skeleton className="h-3 w-44 max-w-full" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="bg-card rounded-2xl p-4 border border-border space-y-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-6 w-20" />
          </div>
        ))}
      </div>
    </div>
  )
}

/** Skeleton for the wallets hero + account groups. */
export function WalletsSkeleton() {
  return (
    <div className="flex flex-col gap-4 px-5" aria-busy="true" aria-label="Memuat dompet">
      <div className="mx-0 rounded-3xl p-6 hero-gradient">
        <Skeleton className="h-3 w-36 bg-white/20 mb-2" />
        <Skeleton className="h-9 w-52 bg-white/20 mb-4" />
        <Skeleton className="h-7 w-64 bg-white/15 rounded-full" />
      </div>
      <div className="bg-white dark:bg-[#111827] rounded-3xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
        <Skeleton className="h-4 w-32" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-3 py-2">
            <Skeleton className="h-9 w-14 rounded-xl" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-3 w-20" />
            </div>
            <Skeleton className="h-4 w-24" />
          </div>
        ))}
      </div>
    </div>
  )
}
