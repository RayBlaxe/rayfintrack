'use client'

import { useState } from 'react'
import { Plus, Target } from 'lucide-react'
import { RealtimeProvider } from '@/components/dashboard/RealtimeProvider'
import { AddGoalModal } from '@/components/goals/AddGoalModal'
import { GoalCard } from '@/components/goals/GoalCard'
import { TopUpGoalModal } from '@/components/goals/TopUpGoalModal'
import { PageHeader } from '@/components/shared/PageHeader'
import { EmptyState, ErrorBanner, ListSkeleton } from '@/components/shared/StateFeedback'
import { StatRow } from '@/components/shared/StatRow'
import { Button } from '@/components/ui/button'
import { useConfirmDelete } from '@/components/wallets/useConfirmDelete'
import { useGoals } from '@/hooks/useGoals'
import { formatRupiah, formatRupiahCompact } from '@/lib/formatters'
import { updateGoalAmount, deleteGoal } from '@/lib/queries'
import { triggerRefresh } from '@/lib/realtimeEvents'
import { Goal } from '@/types'

export default function GoalsPage() {
  const { goals, loading, error, refetch } = useGoals()
  const [addOpen, setAddOpen] = useState(false)
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null)
  const [topUpGoal, setTopUpGoal] = useState<Goal | null>(null)
  const { requestDelete, confirmDialog } = useConfirmDelete()

  const activeGoals = goals.filter((g) => !g.is_achieved)
  const achievedGoals = goals.filter((g) => g.is_achieved)
  const savedTotal = activeGoals.reduce((sum, g) => sum + g.current_amount, 0)
  const targetTotal = activeGoals.reduce((sum, g) => sum + g.target_amount, 0)

  async function handleUpdateAmount(id: string, amount: number) {
    await updateGoalAmount(id, amount)
    triggerRefresh()
    await refetch()
  }

  function confirmDeleteGoal(goal: Goal) {
    requestDelete({
      title: `Hapus target ${goal.title}?`,
      description: `Catatan terkumpul ${formatRupiah(goal.current_amount)} dari ${formatRupiah(goal.target_amount)} akan hilang. Saldo dompet dan transaksi tidak berubah. Tindakan ini tidak bisa dibatalkan.`,
      successMessage: 'Target dihapus',
      run: async () => {
        await deleteGoal(goal.id)
        triggerRefresh()
        await refetch()
      },
    })
  }

  const addButton = (
    <Button type="button" onClick={() => setAddOpen(true)} className="h-11 rounded-lg shadow-none md:h-10">
      <Plus className="h-4 w-4" aria-hidden="true" />
      Tambah target
    </Button>
  )

  const renderSection = (title: string, items: Goal[]) => (
    <section className="overflow-hidden rounded-xl border border-border bg-card">
      <h2 className="flex items-center gap-2 border-b border-border px-4 py-4 text-base font-semibold text-foreground md:px-5">
        {title}
        <span className="text-sm font-normal tabular-nums text-muted-foreground">{items.length}</span>
      </h2>
      <ul className="divide-y divide-border">
        {items.map((goal) => (
          <GoalCard
            key={goal.id}
            goal={goal}
            onTopUp={setTopUpGoal}
            onEdit={setEditingGoal}
            onDelete={confirmDeleteGoal}
          />
        ))}
      </ul>
    </section>
  )

  return (
    <RealtimeProvider>
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Target"
          description="Kumpulkan dana untuk rencana finansialmu"
          actions={goals.length > 0 ? addButton : undefined}
        />

        {error && <ErrorBanner title="Gagal memuat target" message={error} onRetry={refetch} />}

        {loading ? (
          <ListSkeleton rows={3} label="Memuat target" />
        ) : goals.length === 0 ? (
          error ? null : (
            <EmptyState
              className="rounded-xl border border-border bg-card"
              icon={Target}
              title="Belum ada target"
              description="Mulai dari satu target tabungan, misalnya dana darurat, lalu catat setiap setorannya di sini."
              action={addButton}
            />
          )
        ) : (
          <>
            {activeGoals.length > 0 && (
              <StatRow
                className="rounded-xl border border-border bg-card p-4 md:p-5"
                items={[
                  { label: 'Terkumpul', value: formatRupiahCompact(savedTotal) },
                  { label: 'Sisa', value: formatRupiahCompact(Math.max(targetTotal - savedTotal, 0)) },
                  { label: 'Total target', value: formatRupiahCompact(targetTotal) },
                ]}
              />
            )}
            {activeGoals.length > 0 && renderSection('Target aktif', activeGoals)}
            {achievedGoals.length > 0 && renderSection('Tercapai', achievedGoals)}
          </>
        )}
      </div>

      <AddGoalModal open={addOpen} onClose={() => setAddOpen(false)} onCreated={refetch} />
      {editingGoal && (
        <AddGoalModal open goal={editingGoal} onClose={() => setEditingGoal(null)} onCreated={refetch} />
      )}
      {topUpGoal && (
        <TopUpGoalModal
          goal={topUpGoal}
          onClose={() => setTopUpGoal(null)}
          onUpdateAmount={handleUpdateAmount}
        />
      )}

      {confirmDialog}
    </RealtimeProvider>
  )
}
