'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import { ArrowRight, Plus, ReceiptText } from 'lucide-react'
import { useRecurringBills } from '@/hooks/useRecurringBills'
import { BillCard } from '@/components/bills/BillCard'

export function UpcomingBillsCard() {
  const { bills, loading } = useRecurringBills()

  const upcoming = useMemo(() => {
    return bills
      .filter((b) => b.status === 'ACTIVE')
      .sort((a, b) => a.due_date.localeCompare(b.due_date))
      .slice(0, 3)
  }, [bills])

  return (
    <section className="bg-white dark:bg-[#111827] rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4 transition-colors">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="h-7 w-7 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <ReceiptText className="h-4 w-4" aria-hidden="true" />
          </div>
          <h2 className="text-slate-900 dark:text-slate-50 font-bold text-sm tracking-tight">
            Tagihan Terdekat
          </h2>
        </div>

        {!loading && upcoming.length > 0 && (
          <span className="text-[11px] font-semibold font-mono tabular-nums text-slate-500 dark:text-slate-400">
            Top {upcoming.length} aktif
          </span>
        )}
      </div>

      {/* Content */}
      {loading ? (
        <div className="space-y-2.5">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-14 rounded-2xl bg-slate-100 dark:bg-slate-800/70 animate-pulse"
            />
          ))}
        </div>
      ) : upcoming.length === 0 ? (
        <div className="py-3 px-4 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-3">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Belum ada tagihan aktif terdekat.
          </p>
          <Link
            href="/bills"
            className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline shrink-0"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tambah tagihan</span>
          </Link>
        </div>
      ) : (
        <div className="space-y-2">
          {upcoming.map((bill) => (
            <BillCard key={bill.id} bill={bill} compact href="/bills" />
          ))}
        </div>
      )}

      {/* Footer link when items exist */}
      {!loading && upcoming.length > 0 && (
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex justify-end">
          <Link
            href="/bills"
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline transition-colors"
          >
            <span>Lihat semua</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      )}
    </section>
  )
}
