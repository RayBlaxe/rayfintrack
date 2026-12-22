'use client'
import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Trash2 } from 'lucide-react'
import { RealtimeProvider } from '@/components/dashboard/RealtimeProvider'
import { GoalCard } from '@/components/goals/GoalCard'
import { AddGoalModal } from '@/components/goals/AddGoalModal'
import { ErrorBanner } from '@/components/shared/StateFeedback'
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

  return (
    <RealtimeProvider>
      <div className="flex flex-col gap-5 pb-8">
        {/* Header */}
        <div className="px-5 pt-8 pb-2 flex items-center justify-between gap-3">
          <div>
            <h1 className="text-slate-900 dark:text-slate-50 text-2xl font-black tracking-tight">Goals</h1>
            <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">Target &amp; impian finansialmu</p>
          </div>
          <button
            onClick={() => setAddOpen(true)}
            className="h-10 w-10 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-600 dark:text-slate-950 flex items-center justify-center shadow-md hover:shadow-lg transition-all flex-shrink-0"
            title="Tambah Goal Baru"
            aria-label="Tambah Goal Baru"
          >
            <Plus className="h-5 w-5" strokeWidth={2.5} />
          </button>
        </div>

        {/* Stats summary */}
        <div className="px-5 flex gap-3">
          <div className="flex-1 bg-white dark:bg-[#111827] rounded-2xl p-4 border border-slate-200 dark:border-slate-800 shadow-sm">
            <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">Aktif</p>
            <p className="text-slate-900 dark:text-slate-50 font-black text-xl tabular-nums mt-0.5">{activeGoals.length}</p>
          </div>
          <div className="flex-1 bg-white dark:bg-[#111827] rounded-2xl p-4 border border-slate-200 dark:border-slate-800 shadow-sm">
            <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">Tercapai 🎉</p>
            <p className="text-emerald-600 dark:text-emerald-400 font-black text-xl tabular-nums mt-0.5">{achieved.length}</p>
          </div>
        </div>

        {/* Error state */}
        {error && (
          <div className="px-5">
            <ErrorBanner message={error} onRetry={refetch} />
          </div>
        )}

        {/* Active goals */}
        <div className="px-5 flex flex-col gap-4">
          {loading ? (
            Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="bg-slate-200/60 dark:bg-[#111827] rounded-3xl h-32 animate-pulse border border-slate-200 dark:border-slate-800" />
            ))
          ) : activeGoals.length === 0 ? (
            <div className="bg-white dark:bg-[#111827] rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center shadow-sm dark:shadow-none">
              <p className="text-4xl mb-3">🎯</p>
              <p className="text-slate-900 dark:text-slate-100 font-semibold">Belum ada goal aktif</p>
              <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">Tap + di atas untuk menambahkan target nabung baru</p>
            </div>
          ) : (
            activeGoals.map((g, i) => (
              <GoalCard
                key={g.id}
                goal={g}
                index={i}
                onUpdateAmount={handleUpdateAmount}
                onEdit={setEditingGoal}
                onDelete={handleDeleteGoal}
              />
            ))
          )}
        </div>

        {/* Achieved goals */}
        {achieved.length > 0 && (
          <div className="px-5">
            <p className="text-slate-500 dark:text-slate-400 text-xs uppercase tracking-widest font-semibold mb-3">🏆 Tercapai</p>
            <div className="flex flex-col gap-3">
              {achieved.map((g, i) => (
                <GoalCard
                  key={g.id}
                  goal={g}
                  index={i}
                  onUpdateAmount={handleUpdateAmount}
                  onEdit={setEditingGoal}
                  onDelete={handleDeleteGoal}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      <AddGoalModal open={addOpen} onClose={() => setAddOpen(false)} onCreated={refetch} />
      <AddGoalModal
        open={Boolean(editingGoal)}
        goal={editingGoal}
        onClose={() => setEditingGoal(null)}
        onCreated={refetch}
      />

      {/* Delete confirmation dialog (replaces window.confirm) */}
      <AnimatePresence>
        {confirmTarget && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-xs"
              onClick={() => !deleting && setConfirmTarget(null)}
            />
            <motion.div
              role="alertdialog"
              aria-modal="true"
              aria-label="Konfirmasi hapus goal"
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              className="relative w-full max-w-sm bg-white dark:bg-[#111827] rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4"
            >
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-2xl bg-rose-100 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/50 flex items-center justify-center flex-shrink-0">
                  <Trash2 className="h-5 w-5 text-rose-600 dark:text-rose-400" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Hapus goal?</h3>
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 break-words mt-0.5">{confirmTarget.title}</p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setConfirmTarget(null)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={confirmDeleteGoal}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md transition-all active:scale-95 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{deleting ? 'Menghapus...' : 'Ya, Hapus'}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </RealtimeProvider>
  )
}
