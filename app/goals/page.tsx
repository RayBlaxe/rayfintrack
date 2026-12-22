'use client'
import { useState } from 'react'
import { Plus, Target } from 'lucide-react'
import { RealtimeProvider } from '@/components/dashboard/RealtimeProvider'
import { GoalCard } from '@/components/goals/GoalCard'
import { AddGoalModal } from '@/components/goals/AddGoalModal'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { PageHeader } from '@/components/shared/PageHeader'
import { EmptyState, ErrorBanner } from '@/components/shared/StateFeedback'
import { StatRow } from '@/components/shared/StatRow'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { showToast } from '@/components/ui/toast'
import { useGoals } from '@/hooks/useGoals'
import { updateGoalAmount, deleteGoal } from '@/lib/queries'
import { triggerRefresh } from '@/lib/realtimeEvents'
import { Goal } from '@/types'

export default function GoalsPage() {
  const { goals, loading, error, refetch } = useGoals()
  const [addOpen, setAddOpen] = useState(false)
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null)
  const [confirmTarget, setConfirmTarget] = useState<{ id: string; title: string } | null>(null)
  const [deleting, setDeleting] = useState(false)

  const activeGoals = goals.filter(g => !g.is_achieved)
  const achieved   = goals.filter(g =>  g.is_achieved)

  async function handleUpdateAmount(id: string, amount: number) {
    await updateGoalAmount(id, amount)
    triggerRefresh()
    await refetch()
  }

  async function confirmDeleteGoal() {
    if (!confirmTarget) return
    setDeleting(true)
    try {
      await deleteGoal(confirmTarget.id)
      triggerRefresh()
      await refetch()
      showToast(`Goal "${confirmTarget.title}" dihapus`)
      setConfirmTarget(null)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus goal', 'error')
    } finally {
      setDeleting(false)
    }
  }

  function handleDeleteGoal(id: string, title: string) {
    setConfirmTarget({ id, title })
  }

  const renderGoal = (goal: Goal, index: number) => (
    <GoalCard
      key={goal.id}
      goal={goal}
      index={index}
      onUpdateAmount={handleUpdateAmount}
      onEdit={setEditingGoal}
      onDelete={handleDeleteGoal}
    />
  )

  return (
    <RealtimeProvider>
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Target"
          description="Target dan impian finansialmu"
          actions={
            <Button type="button" onClick={() => setAddOpen(true)} className="h-11 rounded-lg shadow-none md:h-10">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Target baru
            </Button>
          }
        />

        {error && <ErrorBanner message={error} onRetry={refetch} />}

        <StatRow
          className="rounded-xl border border-border bg-card p-4 md:p-5"
          items={[
            { label: 'Aktif', value: loading ? <Skeleton className="h-5 w-8" /> : activeGoals.length },
            { label: 'Tercapai', value: loading ? <Skeleton className="h-5 w-8" /> : achieved.length },
          ]}
        />

        {/* Active goals */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2" aria-busy="true" aria-label="Memuat target">
            {[0, 1].map((i) => (
              <Skeleton key={i} className="h-40 rounded-xl" />
            ))}
          </div>
        ) : activeGoals.length === 0 ? (
          error ? null : (
            <EmptyState
              className="rounded-xl border border-border bg-card"
              icon={Target}
              title="Belum ada target aktif"
              description="Tambahkan target nabung pertamamu, misalnya dana darurat."
            />
          )
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">{activeGoals.map(renderGoal)}</div>
        )}

        {/* Achieved goals */}
        {achieved.length > 0 && (
          <section aria-labelledby="achieved-title">
            <h2 id="achieved-title" className="mb-3 text-base font-semibold text-foreground">
              Tercapai
            </h2>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">{achieved.map(renderGoal)}</div>
          </section>
        )}
      </div>

      <AddGoalModal open={addOpen} onClose={() => setAddOpen(false)} onCreated={refetch} />
      <AddGoalModal
        open={Boolean(editingGoal)}
        goal={editingGoal}
        onClose={() => setEditingGoal(null)}
        onCreated={refetch}
      />

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title="Hapus target?"
        description={confirmTarget ? `"${confirmTarget.title}" akan dihapus dan tidak bisa dikembalikan.` : ''}
        confirmLabel="Ya, hapus"
        busy={deleting}
        onConfirm={confirmDeleteGoal}
        onClose={() => setConfirmTarget(null)}
      />
    </RealtimeProvider>
  )
}
