'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowRight, MousePointerClick } from 'lucide-react'
import { SpendingDonutChart } from '@/components/dashboard/SpendingDonutChart'
import { DeltaText } from '@/components/insights/DeltaText'
import { TransactionMiniList } from '@/components/insights/TransactionMiniList'
import { useScrollToDetail } from '@/components/insights/useScrollToDetail'
import { EmptyState } from '@/components/shared/StateFeedback'
import { buttonVariants } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { categoryExpensesHref } from '@/components/transactions/transactionFilters'
import { computeDelta, largestFirst, merchantLabel, type CategorySlice, type SpendGroup } from '@/lib/insights'
import { formatMonthYear, formatPercent, formatRupiah, parseMonthYear } from '@/lib/formatters'
import { cn } from '@/lib/utils'

const DETAIL_ID = 'category-detail'

interface Props {
  slices: CategorySlice[]
  total: number
  /** The period covers several months, while Transaksi shows one at a time. */
  multiMonth: boolean
  comparisonPending: boolean
}

/** Latest month with a transaction in the group. */
function latestMonth(group: SpendGroup): string {
  return group.transactions.reduce((max, t) => (t.transaction_date > max ? t.transaction_date : max), '').slice(0, 7)
}

function SliceDetail({ slice, multiMonth, comparisonPending }: { slice: CategorySlice } & Omit<Props, 'slices' | 'total'>) {
  const count = slice.transactions.length
  const month = latestMonth(slice)

  return (
    <div className="flex h-full flex-col gap-5">
      <div>
        <h3 className="flex items-center gap-2 text-base font-semibold text-foreground">
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: slice.color }}
            aria-hidden="true"
          />
          <span className="min-w-0 truncate">{slice.label}</span>
        </h3>
        <p className="mt-2 text-2xl font-semibold tabular-nums text-foreground">{formatRupiah(slice.amount)}</p>
        <p className="mt-0.5 text-sm tabular-nums text-muted-foreground">
          {formatPercent(slice.share)} dari total pengeluaran
        </p>
      </div>

      <dl className="space-y-2.5 border-y border-border py-4 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">Jumlah transaksi</dt>
          <dd className="font-medium tabular-nums text-foreground">{count}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">Rata-rata per transaksi</dt>
          <dd className="font-medium tabular-nums text-foreground">{formatRupiah(slice.amount / count)}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">Dibanding periode sebelumnya</dt>
          <dd className="text-right text-foreground">
            {comparisonPending ? (
              <Skeleton className="h-4 w-24" />
            ) : slice.previousAmount === null ? (
              <span className="text-muted-foreground">Belum ada data</span>
            ) : (
              <DeltaText delta={computeDelta(slice.amount, slice.previousAmount)} upIsGood={false} />
            )}
          </dd>
        </div>
      </dl>

      <TransactionMiniList
        title="Transaksi terbesar"
        transactions={largestFirst(slice.transactions).slice(0, 3)}
        labelOf={merchantLabel}
      />

      {slice.members.length > 0 ? (
        <div>
          <h4 className="text-xs font-medium text-muted-foreground">Kategori di dalamnya</h4>
          <ul className="mt-1 divide-y divide-border">
            {slice.members.map((member) => (
              <li key={member.id}>
                <Link
                  href={categoryExpensesHref(member.id, latestMonth(member))}
                  className="flex min-h-11 items-center justify-between gap-3 text-sm hover:underline md:min-h-9"
                >
                  <span className="min-w-0 truncate text-foreground">{member.label}</span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">{formatRupiah(member.amount)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="mt-auto">
          <Link
            href={categoryExpensesHref(slice.id, month)}
            className={cn(buttonVariants({ variant: 'outline' }), 'h-11 w-full rounded-lg shadow-none md:h-10')}
          >
            Lihat semua transaksi
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          {multiMonth && (
            <p className="mt-2 text-xs text-muted-foreground">
              Halaman Transaksi menampilkan satu bulan. Dibuka di {formatMonthYear(parseMonthYear(month))}.
            </p>
          )}
        </div>
      )}
    </div>
  )
}

/** "Ke mana uangmu pergi": donut, its legend, and the detail of the selected category. */
export function CategorySection({ slices, total, multiMonth, comparisonPending }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const { ref: detailRef, scrollToDetail } = useScrollToDetail<HTMLElement>()
  // The selection survives a period change as long as the category is still on the chart.
  const selected = slices.find((s) => s.id === selectedId) ?? null

  const toggle = (id: string) => {
    if (id === selected?.id) {
      setSelectedId(null)
      return
    }
    setSelectedId(id)
    scrollToDetail()
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <section
        aria-labelledby="category-title"
        className="@container min-w-0 rounded-xl border border-border bg-card p-4 md:p-5 lg:col-span-7"
      >
        <h2 id="category-title" className="text-base font-semibold text-foreground">
          Ke mana uangmu pergi
        </h2>
        <p className="mt-0.5 text-sm text-muted-foreground">Pilih kategori untuk melihat rinciannya.</p>

        <div className="mt-5 flex flex-col gap-5 @lg:flex-row @lg:items-center @lg:gap-6">
          <SpendingDonutChart slices={slices} total={total} selectedId={selected?.id ?? null} onToggle={toggle} />
          <ul className="min-w-0 flex-1 space-y-0.5">
            {slices.map((slice) => {
              const active = slice.id === selected?.id
              return (
                <li key={slice.id}>
                  <button
                    type="button"
                    onClick={() => toggle(slice.id)}
                    aria-pressed={active}
                    aria-controls={DETAIL_ID}
                    className={cn(
                      'flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2 text-left text-sm transition-colors md:min-h-9',
                      active ? 'bg-surface-2' : 'hover:bg-surface-2/60'
                    )}
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: slice.color }}
                      aria-hidden="true"
                    />
                    <span className={cn('min-w-0 flex-1 truncate text-foreground', active && 'font-semibold')}>
                      {slice.label}
                    </span>
                    <span className="shrink-0 font-medium tabular-nums text-foreground">
                      {formatRupiah(slice.amount)}
                    </span>
                    <span className="w-9 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                      {formatPercent(slice.share)}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      </section>

      <section
        ref={detailRef}
        id={DETAIL_ID}
        aria-label="Rincian kategori"
        // Scrolling here on mobile must clear the dock.
        className="min-w-0 scroll-mb-28 rounded-xl border border-border bg-card p-4 md:p-5 lg:col-span-5 lg:scroll-mb-6"
      >
        {selected ? (
          <SliceDetail slice={selected} multiMonth={multiMonth} comparisonPending={comparisonPending} />
        ) : (
          <EmptyState
            className="h-full justify-center lg:py-16"
            icon={MousePointerClick}
            title="Belum ada kategori yang dipilih"
            description="Klik potongan grafik atau nama kategori untuk melihat jumlah transaksi, perubahan, dan transaksi terbesarnya."
          />
        )}
      </section>
    </div>
  )
}
