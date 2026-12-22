'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import { ReceiptText } from 'lucide-react'
import { useRecurringBills } from '@/hooks/useRecurringBills'
import { getDueStatus } from '@/components/bills/BillCard'
import { ProviderLogo } from '@/components/bills/ProviderLogo'
import { EmptyState, ErrorBanner } from '@/components/shared/StateFeedback'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDateShort, formatRupiah } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import type { BillWithMeta } from '@/types'

function DueLabel({ bill }: { bill: BillWithMeta }) {
  const status = getDueStatus(bill)
  return (
    <span className={cn('block text-xs tabular-nums', status ? ['font-medium', status.className] : 'text-muted-foreground')}>
      {status?.label ?? formatDateShort(bill.due_date.slice(0, 10))}
    </span>
  )
}

export function UpcomingBillsCard() {
  const { bills, loading, error, refetch } = useRecurringBills()

  const upcoming = useMemo(() => {
    return bills
      .filter((b) => b.status === 'ACTIVE')
      .sort((a, b) => a.due_date.localeCompare(b.due_date))
      .slice(0, 3)
  }, [bills])

  return (
    <section
      aria-labelledby="bills-title"
      className="h-full overflow-hidden rounded-xl border border-border bg-card"
    >
      <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-4 md:px-5 md:pt-5">
        <h2 id="bills-title" className="text-base font-semibold text-foreground">
          Tagihan terdekat
        </h2>
        <Link
          href="/bills"
          className="-my-2 rounded-lg py-3 text-sm font-semibold text-primary hover:underline"
        >
          Lihat semua<span className="sr-only"> tagihan</span>
        </Link>
      </div>

      {loading ? (
        <div className="divide-y divide-border" aria-busy="true" aria-label="Memuat tagihan">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-3 px-4 py-3 md:px-5">
              <Skeleton className="h-9 w-9 shrink-0 rounded-lg" />
              <Skeleton className="h-4 flex-1" />
              <Skeleton className="h-4 w-20" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="px-4 pb-4 pt-2 md:px-5 md:pb-5">
          <ErrorBanner title="Gagal memuat tagihan" message={error} onRetry={refetch} />
        </div>
      ) : upcoming.length === 0 ? (
        <EmptyState
          icon={ReceiptText}
          title="Belum ada tagihan aktif"
          description="Catat tagihan rutin supaya jatuh temponya ikut diperhitungkan."
          action={
            <Link href="/bills" className="rounded-lg text-sm font-semibold text-primary hover:underline">
              Tambah tagihan
            </Link>
          }
        />
      ) : (
        <ul className="divide-y divide-border">
          {upcoming.map((bill) => (
            <li key={bill.id}>
              <Link
                href="/bills"
                className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2 focus-visible:-outline-offset-2 md:px-5"
              >
                <ProviderLogo provider={bill.provider} label={bill.name} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-foreground">{bill.name}</span>
                  <DueLabel bill={bill} />
                </span>
                <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
                  {formatRupiah(bill.amount)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
