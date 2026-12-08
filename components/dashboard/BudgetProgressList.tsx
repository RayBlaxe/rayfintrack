'use client'

import { BudgetProgressItem } from './BudgetProgressItem'
import { BudgetWithSpending } from '@/types'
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
    <div className="bg-white dark:bg-[#111827] rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4 transition-colors">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
        <h2 className="flex items-center gap-2 text-slate-900 dark:text-slate-50 font-bold text-sm tracking-tight">
          <PieChart className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <span>Kategori Anggaran Bulan Ini</span>
        </h2>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{budgets.length} Kategori</span>
          {onCopyPreviousMonth && (
            <button
              type="button"
              disabled={copyingPreviousMonth}
              onClick={onCopyPreviousMonth}
              className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-bold transition-all active:scale-95 disabled:opacity-50"
            >
              {copyingPreviousMonth ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>Salin Bulan Lalu</span>
            </button>
          )}
          {onAddBudget && (
            <button
              type="button"
              onClick={onAddBudget}
              className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-xs font-bold transition-all active:scale-95"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah</span>
            </button>
          )}
        </div>
      </div>

      {copyFeedback && (
        <p
          className={`text-xs font-semibold px-3 py-2 rounded-xl border ${
            copyFeedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : copyFeedback.type === 'error'
              ? 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400'
              : 'bg-slate-100 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
          }`}
        >
          {copyFeedback.message}
        </p>
      )}

      <div className="space-y-3">
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 rounded-2xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
            ))}
          </div>
        ) : budgets.length === 0 ? (
          <div className="text-center py-8 text-slate-500 dark:text-slate-400 text-xs space-y-3">
            <p className="text-3xl">📊</p>
            <div>
              <p className="font-bold text-slate-700 dark:text-slate-300 text-sm">Belum ada target anggaran bulan ini.</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Tentukan batas belanja kategori untuk mengontrol keuanganmu.
              </p>
            </div>
            {onAddBudget && (
              <button
                type="button"
                onClick={onAddBudget}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition-all"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Buat Anggaran Sekarang</span>
              </button>
            )}
          </div>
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
    </div>
  )
}
