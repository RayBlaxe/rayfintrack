'use client'

import { useMemo, useState } from 'react'
import { MousePointerClick } from 'lucide-react'
import { AllocationDetails } from '@/components/dashboard/NeedsWantsSavings'
import { TransactionMiniList } from '@/components/insights/TransactionMiniList'
import { useScrollToDetail } from '@/components/insights/useScrollToDetail'
import { Meter } from '@/components/shared/Meter'
import { EmptyState } from '@/components/shared/StateFeedback'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { walletName } from '@/components/wallets/walletDisplay'
import type { Transaction } from '@/types'
import {
  groupSpending,
  largestFirst,
  merchantId,
  merchantLabel,
  type PeriodAllocation,
  type SpendGroup,
} from '@/lib/insights'
import { formatPercent, formatRupiah } from '@/lib/formatters'
import { cn } from '@/lib/utils'

const TOP_MERCHANTS = 8
const TOP_TRANSACTIONS = 5

interface ShareRowProps {
  group: SpendGroup
  selected: boolean
  /** Another row is selected. */
  dimmed: boolean
  onClick: () => void
  controls?: string
}

/** A selectable row: name, count, amount, share of spending. */
function ShareRow({ group, selected, dimmed, onClick, controls }: ShareRowProps) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        aria-pressed={selected}
        aria-controls={controls}
        className={cn(
          'block w-full rounded-lg px-3 py-2.5 text-left transition-colors',
          selected ? 'bg-surface-2' : 'hover:bg-surface-2/60'
        )}
      >
        <span className="flex items-baseline justify-between gap-3 text-sm">
          <span className={cn('min-w-0 truncate text-foreground', selected ? 'font-semibold' : 'font-medium')}>
            {group.label}
          </span>
          <span className="shrink-0 font-semibold tabular-nums text-foreground">{formatRupiah(group.amount)}</span>
        </span>
        <span className="mb-2 mt-0.5 flex justify-between gap-3 text-xs tabular-nums text-muted-foreground">
          <span>{group.transactions.length} transaksi</span>
          <span>{formatPercent(group.share)}</span>
        </span>
        <Meter
          value={group.share}
          label={`Porsi ${group.label}`}
          className={cn('bg-primary', dimmed && 'bg-primary/35')}
          trackClassName={selected ? 'bg-accent' : undefined}
        />
      </button>
    </li>
  )
}

/** One selected id at a time; picking it again clears it. */
function useSelection(groups: SpendGroup[]) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = groups.find((g) => g.id === selectedId) ?? null
  const toggle = (id: string) => setSelectedId(id === selected?.id ? null : id)
  return { selected, toggle }
}

function WalletBreakdown({ expenses }: { expenses: Transaction[] }) {
  const wallets = useMemo(
    () => groupSpending(expenses, (t) => t.source_account, (t) => walletName(t.source_account)),
    [expenses]
  )
  const { selected, toggle } = useSelection(wallets)

  return (
    // Negative margin lines the row text up with the card title.
    <ul className="-mx-3 space-y-1">
      {wallets.map((wallet) => (
        <ShareRow
          key={wallet.id}
          group={wallet}
          selected={wallet.id === selected?.id}
          dimmed={selected !== null && wallet.id !== selected.id}
          onClick={() => toggle(wallet.id)}
        />
      ))}
    </ul>
  )
}

const MERCHANT_DETAIL_ID = 'merchant-detail'

function MerchantBreakdown({ expenses }: { expenses: Transaction[] }) {
  const merchants = useMemo(
    () => groupSpending(expenses, merchantId, merchantLabel).slice(0, TOP_MERCHANTS),
    [expenses]
  )
  const { selected, toggle } = useSelection(merchants)
  const { ref: detailRef, scrollToDetail } = useScrollToDetail<HTMLDivElement>()

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-6">
      <ul className="-mx-3 min-w-0 space-y-1 lg:col-span-7 lg:mr-0">
        {merchants.map((merchant) => (
          <ShareRow
            key={merchant.id}
            group={merchant}
            selected={merchant.id === selected?.id}
            dimmed={selected !== null && merchant.id !== selected.id}
            controls={MERCHANT_DETAIL_ID}
            onClick={() => {
              if (merchant.id !== selected?.id) scrollToDetail()
              toggle(merchant.id)
            }}
          />
        ))}
      </ul>

      <div
        ref={detailRef}
        id={MERCHANT_DETAIL_ID}
        className="min-w-0 scroll-mb-28 border-t border-border pt-5 lg:col-span-5 lg:scroll-mb-6 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0"
      >
        {selected ? (
          <div className="space-y-4">
            <div>
              <h3 className="truncate text-base font-semibold text-foreground">{selected.label}</h3>
              <p className="mt-0.5 text-sm tabular-nums text-muted-foreground">
                {formatRupiah(selected.amount)} dari {selected.transactions.length} transaksi, rata-rata{' '}
                {formatRupiah(selected.amount / selected.transactions.length)}
              </p>
            </div>
            <TransactionMiniList
              title={
                selected.transactions.length > TOP_TRANSACTIONS
                  ? `${TOP_TRANSACTIONS} transaksi terbesar`
                  : 'Transaksi'
              }
              transactions={largestFirst(selected.transactions).slice(0, TOP_TRANSACTIONS)}
              // The merchant is already the heading, so say what was bought.
              labelOf={(t) => t.description?.trim() || t.category}
            />
          </div>
        ) : (
          <EmptyState
            className="h-full justify-center py-6"
            icon={MousePointerClick}
            title="Belum ada merchant yang dipilih"
            description="Pilih merchant untuk melihat transaksi terbesarnya."
          />
        )}
      </div>
    </div>
  )
}

interface Props {
  expenses: Transaction[]
  /** null while budgets are still loading. */
  allocation: PeriodAllocation | null
}

export function BreakdownTabs({ expenses, allocation }: Props) {
  return (
    <section
      aria-labelledby="breakdown-title"
      className="rounded-xl border border-border bg-card p-4 md:p-5"
    >
      <h2 id="breakdown-title" className="text-base font-semibold text-foreground">
        Rincian pengeluaran
      </h2>

      <Tabs defaultValue="bucket" className="mt-2">
        <TabsList aria-label="Rincian pengeluaran berdasarkan">
          <TabsTrigger value="bucket">Bucket 50/30/20</TabsTrigger>
          <TabsTrigger value="wallet">Dompet</TabsTrigger>
          <TabsTrigger value="merchant">Merchant</TabsTrigger>
        </TabsList>

        <TabsContent value="bucket" className="pt-5">
          {allocation ? (
            <AllocationDetails
              allocation={allocation.result}
              months={allocation.months}
              monthlyBaseline={allocation.monthlyBaseline}
              totalBudgetLimit={allocation.monthlyBudget}
              topItems={allocation.topItems}
              className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8"
            />
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8" aria-busy="true" aria-label="Memuat alokasi">
              {[0, 1, 2].map((i) => (
                <div key={i} className="space-y-2">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-1.5 w-full" />
                  <Skeleton className="h-3 w-32" />
                </div>
              ))}
            </div>
          )}
        </TabsContent>
        <TabsContent value="wallet" className="pt-3">
          <WalletBreakdown expenses={expenses} />
        </TabsContent>
        <TabsContent value="merchant" className="pt-3">
          <MerchantBreakdown expenses={expenses} />
        </TabsContent>
      </Tabs>
    </section>
  )
}
