'use client'

import { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import { RealtimeProvider } from '@/components/dashboard/RealtimeProvider'
import { BudgetProgressList } from '@/components/dashboard/BudgetProgressList'
import { DailyBudgetModal } from '@/components/dashboard/DailyBudgetModal'
import { AddBudgetModal } from '@/components/budgets/AddBudgetModal'
import { EditBudgetModal } from '@/components/budgets/EditBudgetModal'
import { MonthPicker } from '@/components/shared/MonthPicker'
import { ErrorBanner } from '@/components/shared/StateFeedback'
import { Skeleton } from '@/components/ui/skeleton'
import { useBudgets } from '@/hooks/useBudgets'
import { useTransactions } from '@/hooks/useTransactions'
import { useDailyBudgetSettings } from '@/hooks/useDailyBudgetSettings'
import { formatRupiahCompact, getMonthYearKey } from '@/lib/formatters'
import { fetchBudgets, insertBudget } from '@/lib/queries'
import { triggerRefresh } from '@/lib/realtimeEvents'
import { BudgetWithSpending } from '@/types'
import { Utensils, Wallet, Settings2, Info } from 'lucide-react'

export default function BudgetsPage() {
  const [date, setDate] = useState(new Date())
  const [dailyModalOpen, setDailyModalOpen] = useState(false)
  const [addModalOpen, setAddModalOpen] = useState(false)
  const [editingBudget, setEditingBudget] = useState<BudgetWithSpending | null>(null)
  const [copyingPrev, setCopyingPrev] = useState(false)
  const [copyFeedback, setCopyFeedback] = useState<{
    type: 'info' | 'success' | 'error'
    message: string
  } | null>(null)
  const { budgets, loading, error, refetch } = useBudgets(date)
  const { transactions } = useTransactions({ date, limit: 5000 })
  const { settings: dailySettings, updateSettings: updateDailySettings } = useDailyBudgetSettings()

  const monthYear = getMonthYearKey(date)
  const existingCategories = budgets.map((b) => b.category)

  useEffect(() => {
    setCopyFeedback(null)
  }, [monthYear])

  async function handleCopyPreviousMonth() {
    setCopyingPrev(true)
    setCopyFeedback(null)
    try {
      const prevDate = new Date(date.getFullYear(), date.getMonth() - 1, 1)
      const prevMonthYear = getMonthYearKey(prevDate)
      const prevBudgets = await fetchBudgets(prevMonthYear)

      if (prevBudgets.length === 0) {
        setCopyFeedback({ type: 'info', message: 'Tidak ada anggaran bulan lalu' })
        return
      }

      const existingSet = new Set(budgets.map((b) => b.category))
      const toCopy = prevBudgets.filter((b) => !existingSet.has(b.category))

      if (toCopy.length === 0) {
        setCopyFeedback({ type: 'info', message: 'Semua kategori sudah ada di bulan ini' })
        return
      }

      await Promise.all(
        toCopy.map((b) =>
          insertBudget({
            month_year: monthYear,
            category: b.category,
            limit_amount: b.limit_amount,
          })
        )
      )

      triggerRefresh()
      await refetch()
      setCopyFeedback({
        type: 'success',
        message: `${toCopy.length} kategori anggaran berhasil disalin dari bulan lalu`,
      })
    } catch (err: any) {
      setCopyFeedback({
        type: 'error',
        message: err?.message || 'Gagal menyalin anggaran dari bulan lalu',
      })
    } finally {
      setCopyingPrev(false)
    }
  }

  const totalLimit = budgets.reduce((s, b) => s + b.limit_amount, 0)
  const totalSpent = budgets.reduce((s, b) => s + b.spent, 0)
  const overBudget = budgets.filter((b) => b.pct >= 100).length

  // Expenses that fall outside any budgeted category this month
  const unbudgeted = useMemo(() => {
    const budgeted = new Set(budgets.map((b) => b.category))
    const total = transactions
      .filter((t) => t.flow_type === 'EXPENSE' && !budgeted.has(t.category))
      .reduce((s, t) => s + t.amount, 0)
    return { total, hasBudgets: budgets.length > 0 }
  }, [transactions, budgets])

  return (
    <RealtimeProvider>
      <div className="flex flex-col gap-5 pb-8">
        {/* Header */}
        <div className="px-5 pt-8 pb-2 flex items-center justify-between">
          <div>
            <h1 className="text-slate-900 dark:text-slate-50 text-2xl font-black tracking-tight">Anggaran & Limit</h1>
            <p className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">Kontrol pengeluaran bulanan &amp; harian</p>
          </div>
          <MonthPicker date={date} onChange={setDate} />
        </div>

        {error && (
          <div className="px-5">
            <ErrorBanner message={error} onRetry={refetch} />
          </div>
        )}

        {/* Monthly Summary Cards */}
        <div className="px-5 grid grid-cols-3 gap-2.5">
          <div className="bg-white dark:bg-[#111827] p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm transition-colors">
            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase mb-1">Total Pagu</p>
            {loading ? (
              <Skeleton className="h-4 w-16" />
            ) : (
              <p className="text-sm font-black tabular-nums text-slate-900 dark:text-slate-50">{formatRupiahCompact(totalLimit)}</p>
            )}
          </div>
          <div className="bg-white dark:bg-[#111827] p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm transition-colors">
            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase mb-1">Terpakai</p>
            {loading ? (
              <Skeleton className="h-4 w-16" />
            ) : (
              <p className="text-sm font-black tabular-nums text-rose-600 dark:text-rose-400">{formatRupiahCompact(totalSpent)}</p>
            )}
          </div>
          <div className="bg-white dark:bg-[#111827] p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm transition-colors">
            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase mb-1">Overbudget</p>
            {loading ? (
              <Skeleton className="h-4 w-16" />
            ) : (
              <p className="text-sm font-black tabular-nums text-amber-600 dark:text-amber-400">{overBudget} Kat</p>
            )}
          </div>
        </div>

        {/* Daily Limits Section */}
        <div className="px-5">
          <div className="bg-white dark:bg-[#111827] rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4 transition-colors">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <span className="text-base">🎯</span>
                <div>
                  <h2 className="text-slate-900 dark:text-slate-50 font-bold text-sm tracking-tight">Target Limit Harian</h2>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">Cegah kebocoran harian (makanan &amp; umum)</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDailyModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 text-xs font-bold shadow-xs transition-all active:scale-95"
              >
                <Settings2 className="h-3.5 w-3.5" />
                <span>Ubah</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {/* Food Limit Card */}
              <div className="p-3 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200/70 dark:border-slate-800 space-y-1">
                <div className="flex items-center gap-1.5 text-orange-600 dark:text-orange-400">
                  <Utensils className="h-3.5 w-3.5" />
                  <span className="text-[11px] font-bold">Makanan &amp; Minum</span>
                </div>
                <p className="text-base font-black tabular-nums text-slate-900 dark:text-slate-100">
                  {formatRupiahCompact(dailySettings.foodDailyLimit)}
                  <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400">/hari</span>
                </p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">Max per hari untuk makan</p>
              </div>

              {/* General Limit Card */}
              <div className="p-3 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200/70 dark:border-slate-800 space-y-1">
                <div className="flex items-center gap-1.5 text-teal-600 dark:text-teal-400">
                  <Wallet className="h-3.5 w-3.5" />
                  <span className="text-[11px] font-bold">Total Harian</span>
                </div>
                <p className="text-base font-black tabular-nums text-slate-900 dark:text-slate-100">
                  {dailySettings.useAutoGeneral ? (
                    <span className="text-emerald-700 dark:text-emerald-400">Otomatis</span>
                  ) : (
                    <>
                      {formatRupiahCompact(dailySettings.generalDailyLimit)}
                      <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400">/hari</span>
                    </>
                  )}
                </p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  {dailySettings.useAutoGeneral ? 'Safe-to-spend dinamis' : 'Target custom harian'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Monthly Category Budgets */}
        <div className="px-5">
          <BudgetProgressList
            budgets={budgets}
            loading={loading}
            onAddBudget={() => setAddModalOpen(true)}
            onSelectBudget={setEditingBudget}
            onCopyPreviousMonth={handleCopyPreviousMonth}
            copyingPreviousMonth={copyingPrev}
            copyFeedback={copyFeedback}
          />
        </div>

        {/* Scope note for "Terpakai" */}
        <div className="mx-5 bg-slate-100/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 space-y-2 transition-colors">
          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
            <Info className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
            <span className="text-xs font-bold">Dari mana angka &ldquo;Terpakai&rdquo; berasal?</span>
          </div>
          {loading ? (
            <Skeleton className="h-3.5 w-3/4" />
          ) : unbudgeted.hasBudgets ? (
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Kartu <span className="font-semibold text-slate-800 dark:text-slate-200">Terpakai</span> hanya
              menjumlahkan pengeluaran dari <span className="font-semibold text-slate-800 dark:text-slate-200">{budgets.length} kategori</span> yang
              sudah kamu anggarkan bulan ini.
              {unbudgeted.total > 0 ? (
                <>
                  {' '}Masih ada{' '}
                  <span className="font-semibold text-amber-700 dark:text-amber-400">
                    {formatRupiahCompact(unbudgeted.total)}
                  </span>{' '}
                  pengeluaran di kategori yang belum dianggarkan —{' '}
                  <Link href="/transactions" className="font-semibold text-emerald-700 dark:text-emerald-400 underline underline-offset-2">
                    lihat di Transaksi
                  </Link>
                  .
                </>
              ) : (
                ' Tidak ada pengeluaran di luar kategori yang dianggarkan.'
              )}
            </p>
          ) : (
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Belum ada anggaran bulan ini. Tambahkan kategori di daftar di bawah supaya pengeluaranmu terpantau —
              pengeluaran di kategori yang belum dianggarkan tidak dihitung di kartu Terpakai.
            </p>
          )}
        </div>
      </div>

      <AddBudgetModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        monthYear={monthYear}
        existingCategories={existingCategories}
        onCreated={refetch}
      />

      <EditBudgetModal
        budget={editingBudget}
        open={!!editingBudget}
        onClose={() => setEditingBudget(null)}
        onSaved={refetch}
      />

      <DailyBudgetModal
        open={dailyModalOpen}
        onClose={() => setDailyModalOpen(false)}
        settings={dailySettings}
        onSave={updateDailySettings}
      />
    </RealtimeProvider>
  )
}
