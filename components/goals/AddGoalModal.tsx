'use client'

import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { FIELD_CLASS, FormDialog, FormError, FormField } from '@/components/shared/FormDialog'
import { Button } from '@/components/ui/button'
import { showToast } from '@/components/ui/toast'
import { Goal, GoalCategory } from '@/types'
import { GOAL_CATEGORY_EMOJI, GOAL_CATEGORY_LABELS, MAX_TRANSACTION_AMOUNT } from '@/lib/constants'
import { friendlyTransactionError } from '@/lib/errorMessages'
import { insertGoal, updateGoal } from '@/lib/queries'
import { formatRupiah, formatAmountInput, extractDigits } from '@/lib/formatters'
import { cn } from '@/lib/utils'

const CATEGORIES: GoalCategory[] = ['EMERGENCY', 'ASSET', 'DREAM', 'EDUCATION', 'TRAVEL', 'OTHER']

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

  const savedAmount = Number(goal?.current_amount || 0)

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
      setError('Tenggat tidak boleh tanggal yang sudah lewat.')
      return
    }
    if (isEdit && amt < savedAmount) {
      setError(`Target tidak boleh lebih kecil dari jumlah terkumpul (${formatRupiah(savedAmount)}).`)
      return
    }

    setSaving(true)
    setError('')
    try {
      if (goal) {
        await updateGoal(goal.id, {
          title: title.trim(),
          target_amount: amt,
          deadline: deadline || null,
          category,
          icon: GOAL_CATEGORY_EMOJI[category] ?? goal.icon ?? '🎯',
          is_achieved: savedAmount >= amt,
        })
        showToast('Target tabungan diperbarui')
      } else {
        await insertGoal({
          title: title.trim(),
          target_amount: amt,
          current_amount: 0,
          deadline: deadline || undefined,
          category,
          icon: GOAL_CATEGORY_EMOJI[category],
        })
        showToast('Target tabungan dibuat')
      }
      onCreated()
      onClose()
    } catch (err) {
      setError(friendlyTransactionError(err, 'Gagal menyimpan target.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      busy={saving}
      title={isEdit ? 'Edit target' : 'Tambah target'}
      description="Tentukan nominal yang ingin dikumpulkan dan tenggatnya"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField label="Nama target">
          <input
            name="title"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value)
              if (error) setError('')
            }}
            placeholder="Contoh: Rumah impian, dana darurat"
            maxLength={80}
            className={FIELD_CLASS}
          />
        </FormField>

        <FormField
          label="Target nominal (Rp)"
          hint={savedAmount > 0 ? `Terkumpul saat ini ${formatRupiah(savedAmount)}` : undefined}
        >
          <input
            name="target_amount"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={formatAmountInput(targetDigits)}
            onChange={(e) => {
              setTargetDigits(extractDigits(e.target.value).slice(0, 13))
              if (error) setError('')
            }}
            placeholder="30.000.000"
            className={cn(FIELD_CLASS, 'font-semibold tabular-nums')}
          />
        </FormField>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Kategori">
            <select
              name="category"
              value={category}
              onChange={(e) => setCategory(e.target.value as GoalCategory)}
              className={FIELD_CLASS}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {GOAL_CATEGORY_EMOJI[c]} {GOAL_CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Tenggat (opsional)">
            <input
              name="deadline"
              type="date"
              value={deadline}
              min={isEdit ? undefined : todayStr()}
              onChange={(e) => {
                setDeadline(e.target.value)
                if (error) setError('')
              }}
              className={cn(FIELD_CLASS, 'tabular-nums')}
            />
          </FormField>
        </div>

        <FormError message={error} />

        <Button type="submit" disabled={saving} className="h-11 w-full rounded-lg shadow-none">
          {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {saving ? 'Menyimpan...' : isEdit ? 'Simpan perubahan' : 'Simpan target'}
        </Button>
      </form>
    </FormDialog>
  )
}
