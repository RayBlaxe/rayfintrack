'use client'

import { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import { RealtimeProvider } from '@/components/dashboard/RealtimeProvider'
import { BudgetProgressList } from '@/components/dashboard/BudgetProgressList'
import { DailyBudgetModal } from '@/components/dashboard/DailyBudgetModal'
import { AddBudgetModal } from '@/components/budgets/AddBudgetModal'
import { EditBudgetModal } from '@/components/budgets/EditBudgetModal'
import { MonthPicker } from '@/components/shared/MonthPicker'
import { PageHeader } from '@/components/shared/PageHeader'
import { ErrorBanner } from '@/components/shared/StateFeedback'
import { StatRow } from '@/components/shared/StatRow'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useConfirmDelete } from '@/components/wallets/useConfirmDelete'
import { useBudgets } from '@/hooks/useBudgets'
import { useCategories } from '@/hooks/useCategories'
import { useTransactions } from '@/hooks/useTransactions'
import { useDailyBudgetSettings } from '@/hooks/useDailyBudgetSettings'
import { excludeBalanceAdjustments } from '@/lib/constants'
import { friendlyTransactionError } from '@/lib/errorMessages'
import { formatMonthYear, formatRupiah, formatRupiahCompact, getMonthYearKey } from '@/lib/formatters'
import { deleteBudget, fetchBudgets, insertBudget } from '@/lib/queries'
import { triggerRefresh } from '@/lib/realtimeEvents'
import { BudgetWithSpending } from '@/types'
import { Plus, Settings2 } from 'lucide-react'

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
  const { requestDelete, confirmDialog } = useConfirmDelete()
  const { emojiMap } = useCategories()
  const { budgets, monthPending: budgetsPending, error: budgetsError, refetch } = useBudgets(date)
  const {
    transactions,
    monthPending: transactionsPending,
    error: transactionsError,
    refetch: refetchTransactions,
  } = useTransactions({ date, limit: 5000 })
  const { settings: dailySettings, updateSettings: updateDailySettings } = useDailyBudgetSettings()

  const error = budgetsError || transactionsError
  const pending = !error && (budgetsPending || transactionsPending)
  const monthYear = getMonthYearKey(date)
  const monthLabel = formatMonthYear(date)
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
    } catch (err) {
      setCopyFeedback({
        type: 'error',
        message: friendlyTransactionError(err, 'Gagal menyalin anggaran dari bulan lalu'),
      })
    } finally {
      setCopyingPrev(false)
    }
  }

  function confirmDeleteBudget(budget: BudgetWithSpending) {
    setEditingBudget(null)
    requestDelete({
      title: `Hapus anggaran ${budget.category}?`,
      description: `Limit ${formatRupiah(budget.limit_amount)} untuk ${monthLabel} akan dihapus. Transaksi di kategori ini tidak berubah.`,
      successMessage: 'Anggaran dihapus',
      run: async () => {
        await deleteBudget(budget.id)
        triggerRefresh()
        await refetch()
      },
    })
  }

  const totalLimit = budgets.reduce((s, b) => s + b.limit_amount, 0)
  const totalSpent = budgets.reduce((s, b) => s + b.spent, 0)
  const overBudget = budgets.filter((b) => b.remaining < 0).length
  const spentOut = budgets.filter((b) => b.remaining === 0).length

  // Expenses that fall outside any budgeted category this month
  const unbudgetedTotal = useMemo(() => {
    const budgeted = new Set(budgets.map((b) => b.category))
    return excludeBalanceAdjustments(transactions)
      .filter((t) => t.flow_type === 'EXPENSE' && !budgeted.has(t.category))
      .reduce((s, t) => s + t.amount, 0)
  }, [transactions, budgets])

  const placeholder = <Skeleton className="h-5 w-16" />

  return (
    <RealtimeProvider>
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Anggaran"
          description="Batas belanja bulanan dan harian"
          actions={
            <Button
              type="button"
              onClick={() => setAddModalOpen(true)}
              disabled={pending || Boolean(error)}
              className="h-11 rounded-lg shadow-none md:h-10"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {/* The short label keeps the button on the title row on phones */}
              <span>
                Tambah<span className="sr-only sm:not-sr-only"> anggaran</span>
              </span>
            </Button>
          }
          month={<MonthPicker date={date} onChange={setDate} />}
        />

        {/* After an error the rows may still belong to another month, so show none of them. */}
        {error ? (
          <ErrorBanner
            title="Gagal memuat anggaran"
            message={error}
            onRetry={() => {
              refetch()
              refetchTransactions()
            }}
          />
        ) : (
          <>
            {/* Monthly summary, with the scope of "Terpakai" spelled out below it */}
            <section aria-label="Ringkasan anggaran" className="rounded-xl border border-border bg-card p-4 md:p-5">
              <StatRow
                items={[
                  { label: 'Total limit', value: pending ? placeholder : formatRupiahCompact(totalLimit) },
                  {
                    label: 'Terpakai',
                    value: pending ? placeholder : formatRupiahCompact(totalSpent),
                    valueClassName: totalLimit > 0 && totalSpent > totalLimit ? 'text-expense' : undefined,
                  },
                  {
                    label: 'Melebihi anggaran',
                    value: pending ? placeholder : `${overBudget} kategori`,
                    valueClassName: overBudget > 0 ? 'text-expense' : undefined,
                    hint:
                      !pending && spentOut > 0 ? (
                        <span className="text-warning">{spentOut} anggaran habis</span>
                      ) : undefined,
                  },
                ]}
              />
              <div className="mt-4 border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">
                {pending ? (
                  <Skeleton className="h-4 w-3/4" />
                ) : budgets.length > 0 ? (
                  <p>
                    Terpakai hanya menjumlahkan pengeluaran dari {budgets.length} kategori yang sudah dianggarkan bulan
                    ini.{' '}
                    {unbudgetedTotal > 0 ? (
                      <>
                        Masih ada{' '}
                        <span className="font-semibold tabular-nums text-warning">
                          {formatRupiah(unbudgetedTotal)}
                        </span>{' '}
                        di kategori yang belum dianggarkan.{' '}
                        <Link
                          href={`/transactions?type=EXPENSE&month=${monthYear}`}
                          className="font-semibold text-primary underline underline-offset-2"
                        >
                          Lihat di Transaksi
                        </Link>
                      </>
                    ) : (
                      'Tidak ada pengeluaran di luar kategori yang dianggarkan.'
                    )}
                  </p>
                ) : (
                  <p>
                    Belum ada anggaran bulan ini. Pengeluaran di kategori yang belum dianggarkan tidak dihitung di
                    Terpakai.
                  </p>
                )}
              </div>
            </section>

            <BudgetProgressList
              budgets={budgets}
              loading={pending}
              emojiMap={emojiMap}
              onAddBudget={() => setAddModalOpen(true)}
              onSelectBudget={setEditingBudget}
              onCopyPreviousMonth={handleCopyPreviousMonth}
              copyingPreviousMonth={copyingPrev}
              copyFeedback={copyFeedback}
            />
          </>
        )}

        {/* Daily limits */}
        <section
          aria-labelledby="daily-limit-title"
          className="rounded-xl border border-border bg-card p-4 md:p-5"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 id="daily-limit-title" className="text-base font-semibold text-foreground">
                Limit harian
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">Cegah kebocoran kecil setiap hari</p>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDailyModalOpen(true)}
              aria-label="Ubah limit harian"
              className="h-11 rounded-lg px-3 shadow-none md:h-9"
            >
              <Settings2 className="h-4 w-4" aria-hidden="true" />
              Ubah
            </Button>
          </div>

          <StatRow
            className="mt-4 border-t border-border pt-4"
            items={[
              {
                label: 'Makanan & minum',
                value: `${formatRupiah(dailySettings.foodDailyLimit)}/hari`,
                hint: 'Maksimal untuk makan',
              },
              {
                label: 'Total harian',
                value: dailySettings.useAutoGeneral
                  ? 'Otomatis'
                  : `${formatRupiah(dailySettings.generalDailyLimit)}/hari`,
                hint: dailySettings.useAutoGeneral ? 'Mengikuti sisa anggaran' : 'Target custom',
              },
            ]}
          />
        </section>
      </div>

      <AddBudgetModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        monthYear={monthYear}
        monthLabel={monthLabel}
        existingCategories={existingCategories}
        onCreated={refetch}
      />

      <EditBudgetModal
        budget={editingBudget}
        monthLabel={monthLabel}
        open={!!editingBudget}
        onClose={() => setEditingBudget(null)}
        onSaved={refetch}
        onDelete={confirmDeleteBudget}
      />

      <DailyBudgetModal
        open={dailyModalOpen}
        onClose={() => setDailyModalOpen(false)}
        settings={dailySettings}
        onSave={updateDailySettings}
      />

      {confirmDialog}
    </RealtimeProvider>
  )
}
