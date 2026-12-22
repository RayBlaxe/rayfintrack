'use client'

import { useMemo, useState } from 'react'
import { ChevronRight, ListFilter, Plus, ReceiptText } from 'lucide-react'
import { RealtimeProvider } from '@/components/dashboard/RealtimeProvider'
import { BillCard } from '@/components/bills/BillCard'
import { ProviderLogo } from '@/components/bills/ProviderLogo'
import { AddBillModal } from '@/components/bills/AddBillModal'
import { EditBillModal } from '@/components/bills/EditBillModal'
import { PayBillModal } from '@/components/bills/PayBillModal'
import { getTodayJakartaDateString } from '@/components/bills/billFormHelpers'
import { Meter } from '@/components/shared/Meter'
import { PageHeader } from '@/components/shared/PageHeader'
import { BillsSkeleton, EmptyState, ErrorBanner } from '@/components/shared/StateFeedback'
import { StatRow } from '@/components/shared/StatRow'
import { Button } from '@/components/ui/button'
import { useConfirmDelete } from '@/components/wallets/useConfirmDelete'
import { useRecurringBills } from '@/hooks/useRecurringBills'
import { deleteRecurringBill } from '@/lib/queries'
import { triggerRefresh } from '@/lib/realtimeEvents'
import { BILL_PRESETS, BILL_TYPE_META, BillPreset } from '@/lib/constants'
import { formatRupiah, formatRupiahCompact } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { BillWithMeta } from '@/types'

type BillTab = 'all' | 'week' | 'subscription' | 'debt'

const TABS: { key: BillTab; label: string }[] = [
  { key: 'all', label: 'Semua' },
  { key: 'week', label: '7 hari' },
  { key: 'subscription', label: 'Langganan' },
  { key: 'debt', label: 'Utang & kartu' },
]

type GroupKey = 'overdue' | 'week' | 'month' | 'later' | 'paused' | 'done'

interface BillGroupConfig {
  key: GroupKey
  title: string
  overdue?: boolean
  collapsible?: boolean
}

const GROUP_CONFIGS: BillGroupConfig[] = [
  { key: 'overdue', title: 'Terlambat', overdue: true },
  { key: 'week', title: '7 hari ke depan' },
  { key: 'month', title: 'Bulan ini' },
  { key: 'later', title: 'Nanti' },
  { key: 'paused', title: 'Dijeda' },
  { key: 'done', title: 'Selesai', collapsible: true },
]

function toJakartaYearMonth(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value.slice(0, 7)
  }
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) {
    return value.slice(0, 7)
  }
  return parsed.toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' }).slice(0, 7)
}

export default function BillsPage() {
  const { bills, payments, loading, error, refetch } = useRecurringBills()

  const [tab, setTab] = useState<BillTab>('all')
  const [addOpen, setAddOpen] = useState(false)
  const [addPreset, setAddPreset] = useState<Partial<BillPreset> | null>(null)
  const [selectedBill, setSelectedBill] = useState<BillWithMeta | null>(null)
  const [payingBill, setPayingBill] = useState<BillWithMeta | null>(null)
  const [doneExpanded, setDoneExpanded] = useState(false)
  const { requestDelete, confirmDialog } = useConfirmDelete()

  const currentMonth = useMemo(() => getTodayJakartaDateString().slice(0, 7), [])

  const summary = useMemo(() => {
    const activeBills = bills.filter((b) => b.status === 'ACTIVE')
    const due7Bills = activeBills.filter(
      (b) => b.daysUntilDue >= 0 && b.daysUntilDue <= 7
    )
    const overdueBills = activeBills.filter((b) => b.isOverdue)

    const due7Sum = due7Bills.reduce((sum, b) => sum + b.amount, 0)
    const monthlyTotal = activeBills.reduce(
      (sum, b) => sum + b.monthlyEquivalent,
      0
    )
    const overdueSum = overdueBills.reduce((sum, b) => sum + b.amount, 0)

    const paidIdsThisMonth = new Set<string>()
    for (const p of payments) {
      if (toJakartaYearMonth(p.paid_at) === currentMonth) {
        paidIdsThisMonth.add(p.bill_id)
      }
    }
    for (const b of bills) {
      if (b.last_paid_at && toJakartaYearMonth(b.last_paid_at) === currentMonth) {
        paidIdsThisMonth.add(b.id)
      }
    }

    const thisMonthCycleBills = bills.filter(
      (b) =>
        b.status !== 'PAUSED' &&
        (paidIdsThisMonth.has(b.id) ||
          (b.status === 'ACTIVE' && b.due_date.slice(0, 7) <= currentMonth))
    )

    const paidCount = thisMonthCycleBills.filter((b) =>
      paidIdsThisMonth.has(b.id)
    ).length
    const totalCount = thisMonthCycleBills.length
    const paidPct =
      totalCount > 0 ? Math.min(100, Math.round((paidCount / totalCount) * 100)) : 0

    return {
      activeCount: activeBills.length,
      due7Count: due7Bills.length,
      due7Sum,
      monthlyTotal,
      overdueCount: overdueBills.length,
      overdueSum,
      paidCount,
      totalCount,
      paidPct,
    }
  }, [bills, payments, currentMonth])

  const filteredBills = useMemo(() => {
    switch (tab) {
      case 'week':
        return bills.filter((b) => b.status === 'ACTIVE' && b.daysUntilDue <= 7)
      case 'subscription':
        return bills.filter((b) => b.bill_type === 'SUBSCRIPTION')
      case 'debt':
        return bills.filter(
          (b) =>
            b.bill_type === 'CREDIT_CARD' ||
            b.bill_type === 'PAY_LATER' ||
            b.bill_type === 'LOAN'
        )
      case 'all':
      default:
        return bills
    }
  }, [bills, tab])

  const groupedBills = useMemo(() => {
    const buckets: Record<GroupKey, BillWithMeta[]> = {
      overdue: [],
      week: [],
      month: [],
      later: [],
      paused: [],
      done: [],
    }

    for (const bill of filteredBills) {
      if (bill.status === 'PAUSED') {
        buckets.paused.push(bill)
      } else if (bill.status === 'DONE') {
        buckets.done.push(bill)
      } else if (bill.daysUntilDue < 0) {
        buckets.overdue.push(bill)
      } else if (bill.daysUntilDue <= 7) {
        buckets.week.push(bill)
      } else if (bill.due_date.slice(0, 7) === currentMonth) {
        buckets.month.push(bill)
      } else {
        buckets.later.push(bill)
      }
    }

    return GROUP_CONFIGS.map((cfg) => {
      const items = buckets[cfg.key]
      const subtotal = items.reduce((sum, item) => sum + item.amount, 0)
      return {
        ...cfg,
        items,
        subtotal,
      }
    }).filter((group) => group.items.length > 0)
  }, [filteredBills, currentMonth])

  function openNewBill(preset?: Partial<BillPreset>) {
    setAddPreset(preset ?? null)
    setAddOpen(true)
  }

  function confirmDeleteBill(bill: BillWithMeta) {
    setSelectedBill(null)
    requestDelete({
      title: `Hapus ${bill.name}?`,
      description:
        'Tagihan ini beserta riwayat pembayarannya akan dihapus. Transaksi yang sudah tercatat tidak berubah. Tindakan ini tidak bisa dibatalkan.',
      successMessage: 'Tagihan dihapus',
      run: async () => {
        await deleteRecurringBill(bill.id)
        triggerRefresh()
        await refetch()
      },
    })
  }

  return (
    <RealtimeProvider>
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Tagihan"
          description="Tagihan rutin dan langganan dalam satu tempat"
          actions={
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => openNewBill({ bill_type: 'SUBSCRIPTION' })}
                className="h-11 rounded-lg shadow-none md:h-10"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Langganan
              </Button>
              <Button
                type="button"
                onClick={() => openNewBill()}
                className="h-11 rounded-lg shadow-none md:h-10"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Tagihan baru
              </Button>
            </>
          }
        />

        {error && <ErrorBanner title="Gagal memuat tagihan" message={error} onRetry={refetch} />}

        {loading ? (
          <BillsSkeleton />
        ) : bills.length === 0 ? (
          error ? null : (
            <div className="rounded-xl border border-border bg-card pb-5">
              <EmptyState
                icon={ReceiptText}
                title="Belum ada tagihan atau langganan"
                description="Catat tagihan listrik, internet, cicilan, atau langganan streaming agar jatuh tempo selalu terpantau."
                action={
                  <Button
                    type="button"
                    onClick={() => openNewBill()}
                    className="h-11 rounded-lg shadow-none md:h-10"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Buat tagihan
                  </Button>
                }
              />
              <div className="border-t border-border px-4 pt-5 md:px-5">
                <h2 className="text-sm font-semibold text-foreground">Tambah cepat dari layanan populer</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {BILL_PRESETS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => openNewBill(preset)}
                      className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 py-2 text-left transition-colors hover:bg-surface-2"
                    >
                      <ProviderLogo provider={preset.provider} label={preset.name} size="sm" />
                      <span>
                        <span className="block text-sm font-medium leading-tight text-foreground">
                          {preset.name}
                        </span>
                        <span className="block text-xs leading-tight text-muted-foreground">
                          {BILL_TYPE_META[preset.bill_type].label}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )
        ) : (
          <>
            {/* Summary */}
            <section
              aria-label="Ringkasan tagihan"
              className="rounded-xl bg-hero p-4 text-hero-foreground md:p-5"
            >
              <p className="text-sm text-hero-muted">Total tagihan per bulan</p>
              <p className="mt-1 text-[32px] font-semibold leading-tight tracking-tight tabular-nums text-hero-accent sm:text-[40px]">
                {formatRupiah(summary.monthlyTotal)}
              </p>
              <p className="mt-2 text-sm text-hero-muted">
                Dari {summary.activeCount} tagihan aktif, dirata-ratakan per bulan
              </p>

              <StatRow
                tone="hero"
                className="mt-6 border-t border-hero-foreground/15 pt-4"
                items={[
                  {
                    label: 'Jatuh tempo 7 hari',
                    value: formatRupiahCompact(summary.due7Sum),
                    hint: `${summary.due7Count} tagihan`,
                    valueClassName: summary.due7Count > 0 ? 'text-hero-warning' : undefined,
                  },
                  {
                    label: 'Terlambat',
                    value: formatRupiahCompact(summary.overdueSum),
                    hint: `${summary.overdueCount} tagihan`,
                    valueClassName: summary.overdueCount > 0 ? 'text-hero-expense' : undefined,
                  },
                ]}
              />

              <div className="mt-4 space-y-2">
                <div className="flex items-center justify-between gap-3 text-xs text-hero-muted">
                  <span>
                    Sudah dibayar bulan ini{' '}
                    <span className="font-semibold tabular-nums text-hero-foreground">
                      {summary.paidCount} dari {summary.totalCount}
                    </span>
                  </span>
                  <span className="tabular-nums">{summary.paidPct}%</span>
                </div>
                <Meter
                  value={summary.paidPct}
                  label={`Sudah dibayar bulan ini: ${summary.paidCount} dari ${summary.totalCount}`}
                  className="bg-hero-accent"
                  trackClassName="bg-hero-foreground/15"
                />
              </div>
            </section>

            <div className="flex flex-col gap-4">
              {/* Filter chips. The negative margin lets the row scroll to the screen edge. */}
              <div
                role="group"
                aria-label="Tampilkan"
                className="scrollbar-hide -mx-4 flex gap-2 overflow-x-auto px-4 py-1 md:mx-0 md:px-1"
              >
                {TABS.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setTab(t.key)}
                    aria-pressed={tab === t.key}
                    className={cn(
                      'h-11 shrink-0 whitespace-nowrap rounded-lg border px-4 text-sm font-medium transition-colors md:h-9',
                      tab === t.key
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-card text-muted-foreground hover:bg-surface-2 hover:text-foreground'
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {groupedBills.length === 0 && (
                <EmptyState
                  className="rounded-xl border border-border bg-card"
                  icon={ListFilter}
                  title="Tidak ada tagihan di kategori ini"
                  action={
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setTab('all')}
                      className="h-11 rounded-lg shadow-none md:h-10"
                    >
                      Lihat semua tagihan
                    </Button>
                  }
                />
              )}

              {groupedBills.map((group) => {
                const isCollapsed = group.collapsible && !doneExpanded
                const heading = (
                  <>
                    <span className="flex min-w-0 items-center gap-2">
                      {group.collapsible && (
                        <ChevronRight
                          className={cn(
                            'h-4 w-4 shrink-0 text-muted-foreground transition-transform',
                            doneExpanded && 'rotate-90'
                          )}
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={cn(
                          'text-base font-semibold',
                          group.overdue ? 'text-expense' : 'text-foreground'
                        )}
                      >
                        {group.title}
                      </span>
                      <span className="text-sm tabular-nums text-muted-foreground">{group.items.length}</span>
                    </span>
                    <span className="shrink-0 text-sm font-medium tabular-nums text-muted-foreground">
                      {formatRupiah(group.subtotal)}
                    </span>
                  </>
                )

                return (
                  <section
                    key={group.key}
                    className={cn(
                      'overflow-hidden rounded-xl border bg-card',
                      group.overdue ? 'border-expense/40' : 'border-border'
                    )}
                  >
                    <h2>
                      {group.collapsible ? (
                        <button
                          type="button"
                          onClick={() => setDoneExpanded((prev) => !prev)}
                          aria-expanded={doneExpanded}
                          className="flex w-full items-center justify-between gap-3 px-4 py-4 text-left transition-colors hover:bg-surface-2/60 focus-visible:-outline-offset-2 md:px-5"
                        >
                          {heading}
                        </button>
                      ) : (
                        <span className="flex items-center justify-between gap-3 px-4 py-4 md:px-5">{heading}</span>
                      )}
                    </h2>

                    {!isCollapsed && (
                      <ul className="divide-y divide-border border-t border-border">
                        {group.items.map((bill) => (
                          <BillCard
                            key={bill.id}
                            bill={bill}
                            onPay={setPayingBill}
                            onEdit={setSelectedBill}
                            onDelete={confirmDeleteBill}
                          />
                        ))}
                      </ul>
                    )}
                  </section>
                )
              })}
            </div>
          </>
        )}
      </div>

      <AddBillModal
        open={addOpen}
        onClose={() => {
          setAddOpen(false)
          setAddPreset(null)
        }}
        onCreated={refetch}
        initialPreset={addPreset}
      />

      <EditBillModal
        bill={selectedBill}
        open={Boolean(selectedBill)}
        onClose={() => setSelectedBill(null)}
        onSaved={refetch}
        onDelete={confirmDeleteBill}
      />

      <PayBillModal
        bill={payingBill}
        open={Boolean(payingBill)}
        onClose={() => setPayingBill(null)}
        onPaid={refetch}
      />

      {confirmDialog}
    </RealtimeProvider>
  )
}
