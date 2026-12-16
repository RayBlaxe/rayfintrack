'use client'

import { useEffect, useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Goal, GoalCategory } from '@/types'
import { GOAL_CATEGORY_EMOJI, GOAL_CATEGORY_LABELS, MAX_TRANSACTION_AMOUNT } from '@/lib/constants'
import { insertGoal, updateGoal } from '@/lib/queries'
import { formatRupiah, formatAmountInput, extractDigits } from '@/lib/formatters'
import { showToast } from '@/components/ui/toast'

const CATEGORIES: GoalCategory[] = ['EMERGENCY', 'ASSET', 'DREAM', 'EDUCATION', 'TRAVEL', 'OTHER']

const DEFAULT_ICONS: Record<GoalCategory, string> = {
  EMERGENCY: '🛡️', ASSET: '🏠', DREAM: '✨', EDUCATION: '🎓', TRAVEL: '✈️', OTHER: '🎯',
}

function todayStr(): string {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' })
}

interface Props {
  open: boolean
  onClose: () => void
  onCreated: () => void
  /** When provided the modal edits this goal instead of creating a new one. */
  goal?: Goal | null
}

export function AddGoalModal({ open, onClose, onCreated, goal }: Props) {
  const isEdit = Boolean(goal)
  const [title, setTitle] = useState('')
  const [targetDigits, setTargetDigits] = useState('')
  const [deadline, setDeadline] = useState('')
  const [category, setCategory] = useState<GoalCategory>('DREAM')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // Prefill (or reset) whenever the modal opens or the target goal changes.
  useEffect(() => {
    if (!open) return
    if (goal) {
      setTitle(goal.title)
      setTargetDigits(String(Math.round(goal.target_amount || 0)))
      setDeadline(goal.deadline ? goal.deadline.slice(0, 10) : '')
      setCategory((goal.category as GoalCategory) || 'DREAM')
    } else {
      setTitle('')
      setTargetDigits('')
      setDeadline('')
      setCategory('DREAM')
    }
    setError('')
  }, [open, goal])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const amt = Number(targetDigits)

    if (!title.trim()) {
      setError('Nama target wajib diisi.')
      return
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      setError('Target nominal harus lebih dari 0.')
      return
    }
    if (amt > MAX_TRANSACTION_AMOUNT) {
      setError('Nominal terlalu besar. Maksimal Rp 9.999.999.999.999.')
      return
    }
    if (deadline && deadline < todayStr() && !isEdit) {
      setError('Deadline tidak boleh tanggal yang sudah lewat.')
      return
    }
    if (isEdit && goal && amt < Number(goal.current_amount || 0)) {
      setError(`Target tidak boleh lebih kecil dari jumlah terkumpul (${formatRupiah(Number(goal.current_amount || 0))}).`)
      return
    }

    setSaving(true)
    setError('')
    try {
      if (isEdit && goal) {
        await updateGoal(goal.id, {
          title: title.trim(),
          target_amount: amt,
          deadline: deadline || null,
          category,
          icon: DEFAULT_ICONS[category] ?? goal.icon ?? '🎯',
          is_achieved: Number(goal.current_amount || 0) >= amt,
        })
        showToast('Target tabungan diperbarui')
      } else {
        await insertGoal({
          title: title.trim(),
          target_amount: amt,
          current_amount: 0,
          deadline: deadline || undefined,
          category,
          icon: DEFAULT_ICONS[category],
        })
        showToast('Target tabungan dibuat')
      }
      setTitle(''); setTargetDigits(''); setDeadline(''); setCategory('DREAM')
      onCreated()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal menyimpan goal.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-slate-900 dark:text-slate-50 font-bold">
            {isEdit ? 'Edit Target Tabungan' : 'Tambah Target Tabungan'}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Category */}
          <div>
            <p className="text-slate-700 dark:text-slate-300 font-semibold text-xs mb-2">Kategori Target</p>
            <div className="flex gap-2 flex-wrap">
              {CATEGORIES.map(c => {
                const selected = category === c
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCategory(c)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs transition-all ${
                      selected
                        ? 'bg-emerald-500/10 dark:bg-emerald-950/40 border-2 border-emerald-600 dark:border-emerald-400 text-emerald-800 dark:text-emerald-200 font-bold'
                        : 'bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {GOAL_CATEGORY_EMOJI[c]} {GOAL_CATEGORY_LABELS[c]}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <p className="text-slate-700 dark:text-slate-300 font-semibold text-xs mb-1.5">Nama Target</p>
            <Input
              value={title}
              onChange={e => { setTitle(e.target.value); if (error) setError('') }}
              placeholder="Contoh: Rumah impian, Dana darurat..."
              maxLength={80}
            />
          </div>

          <div>
            <p className="text-slate-700 dark:text-slate-300 font-semibold text-xs mb-1.5">Target Nominal (Rp)</p>
            <Input
              value={formatAmountInput(targetDigits)}
              onChange={e => {
                setTargetDigits(extractDigits(e.target.value).slice(0, 13))
                if (error) setError('')
              }}
              placeholder="30.000.000"
              inputMode="numeric"
            />
            {isEdit && goal && Number(goal.current_amount || 0) > 0 && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Terkumpul saat ini: {formatRupiah(Number(goal.current_amount))}
              </p>
            )}
          </div>

          <div>
            <p className="text-slate-700 dark:text-slate-300 font-semibold text-xs mb-1.5">Deadline (opsional)</p>
            <Input
              type="date"
              value={deadline}
              min={isEdit ? undefined : todayStr()}
              onChange={e => { setDeadline(e.target.value); if (error) setError('') }}
            />
          </div>

          {error && <p role="alert" className="text-red-600 dark:text-red-400 text-xs font-semibold">{error}</p>}

          <button
            type="submit"
            disabled={saving}
            className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-bold text-sm shadow-md transition-all active:scale-[0.99] disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : isEdit ? 'Simpan Perubahan' : 'Simpan Target 🎯'}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
