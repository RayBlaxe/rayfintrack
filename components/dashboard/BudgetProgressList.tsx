'use client'

import { BudgetProgressItem } from './BudgetProgressItem'
import { BudgetWithSpending } from '@/types'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/shared/StateFeedback'
import { cn } from '@/lib/utils'
import { PieChart, Plus, Copy, Loader2 } from 'lucide-react'

interface Props {
  budgets: BudgetWithSpending[]
  loading?: boolean
  onAddBudget?: () => void
  onSelectBudget?: (budget: BudgetWithSpending) => void
  onCopyPreviousMonth?: () => void
  copyingPreviousMonth?: boolean
  copyFeedback?: { type: 'info' | 'success' | 'error'; message: string } | null
}

export function BudgetProgressList({
  budgets,
  loading,
  onAddBudget,
  onSelectBudget,
  onCopyPreviousMonth,
  copyingPreviousMonth = false,
  copyFeedback = null,
}: Props) {
  return (
    <section aria-labelledby="budget-list-title" className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 md:px-5">
        <h2 id="budget-list-title" className="text-base font-semibold text-foreground">
          Anggaran per kategori{' '}
          {!loading && (
            <span className="text-sm font-normal tabular-nums text-muted-foreground">{budgets.length}</span>
          )}
        </h2>
        <div className="flex items-center gap-2">
          {onCopyPreviousMonth && (
            <Button
              type="button"
              variant="outline"
              disabled={copyingPreviousMonth}
              onClick={onCopyPreviousMonth}
              className="h-11 rounded-lg px-3 shadow-none md:h-9"
            >
              {copyingPreviousMonth ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              Salin bulan lalu
            </Button>
          )}
          {onAddBudget && (
            <Button type="button" onClick={onAddBudget} className="h-11 rounded-lg px-3 shadow-none md:h-9">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tambah
            </Button>
          )}
        </div>
      </div>

      {copyFeedback && (
        <p
          role="status"
          className={cn(
            'border-t border-border px-4 py-3 text-sm md:px-5',
            copyFeedback.type === 'success'
              ? 'text-income'
              : copyFeedback.type === 'error'
              ? 'text-expense'
              : 'text-muted-foreground'
          )}
        >
          {copyFeedback.message}
        </p>
      )}

      <div className="divide-y divide-border border-t border-border">
        {loading ? (
          [1, 2, 3].map((i) => (
            <div key={i} className="space-y-2 px-4 py-4 md:px-5">
              <div className="flex justify-between">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-24" />
              </div>
              <Skeleton className="h-1.5 w-full" />
              <Skeleton className="h-3 w-20" />
            </div>
          ))
        ) : budgets.length === 0 ? (
          <EmptyState
            icon={PieChart}
            title="Belum ada anggaran bulan ini"
            description="Tentukan batas belanja per kategori untuk mengontrol keuanganmu."
          />
        ) : (
          budgets.map((b) => (
            <BudgetProgressItem
              key={b.id}
              budget={b}
              onClick={onSelectBudget ? () => onSelectBudget(b) : undefined}
            />
          ))
        )}
      </div>
    </section>
  )
}
