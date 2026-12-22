'use client'

import { useState, useEffect, useId } from 'react'
import { Loader2 } from 'lucide-react'
import { formatRupiah } from '@/lib/formatters'
import { compute503020, setStoredEstimatedIncome } from '@/lib/financialEngine'
import { triggerRefresh } from '@/lib/realtimeEvents'
import { useAuth } from '@/context/AuthContext'
import { useUserSettings } from '@/hooks/useUserSettings'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { StatRow } from '@/components/shared/StatRow'
import { showToast } from '@/components/ui/toast'

interface Props {
  currentBaseline: number
  totalBudgetLimit: number
  open: boolean
  onClose: () => void
  onSaved: () => void
}

export function NeedsWantsSavingsModal({
  currentBaseline,
  totalBudgetLimit,
  open,
  onClose,
  onSaved,
}: Props) {
  const { user } = useAuth()
  const { updateSettings: updateUserSettings } = useUserSettings()
  const [estimatedIncome, setEstimatedIncome] = useState(String(currentBaseline || totalBudgetLimit || 5000000))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const inputId = useId()

  // Re-sync the input when the modal opens (e.g. after cloud settings arrive).
  useEffect(() => {
    if (open) {
      setEstimatedIncome(String(currentBaseline || totalBudgetLimit || 5000000))
      setError('')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, currentBaseline])

  const numericBaseline = Number(estimatedIncome) || 0
  // Targets only: no spending goes in, just the baseline being previewed.
  const preview = numericBaseline > 0 ? compute503020(0, 0, 0, 0, 1, 1, numericBaseline) : null

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (isNaN(numericBaseline) || numericBaseline <= 0) {
      setError('Masukkan angka estimasi pemasukan / target anggaran yang valid')
      return
    }

    setSaving(true)
    // Keep localStorage hot as offline fallback, then sync to Supabase.
    setStoredEstimatedIncome(user?.id, numericBaseline)
    const synced = await updateUserSettings({ custom_baseline: numericBaseline })
    setSaving(false)
    triggerRefresh()
    onSaved()
    onClose()
    showToast(
      synced
        ? 'Target 50/30/20 tersimpan & tersinkron ke semua perangkat'
        : 'Target 50/30/20 tersimpan di perangkat ini (cloud belum tersedia)'
    )
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto">
        <DialogHeader className="pr-10">
          <DialogTitle>Atur acuan 50/30/20</DialogTitle>
          <DialogDescription>
            Di awal bulan sebelum gajian cair, pengeluaran dibandingkan dengan acuan bulanan ini, supaya rasio tidak
            melonjak dan skor finansial tetap adil.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSave} className="space-y-5">
          <div className="space-y-2">
            <label htmlFor={inputId} className="block text-sm font-medium text-foreground">
              Estimasi pemasukan / target anggaran (Rp)
            </label>
            <input
              id={inputId}
              type="number"
              required
              min="100000"
              value={estimatedIncome}
              onChange={(e) => setEstimatedIncome(e.target.value)}
              placeholder="5000000"
              className="h-11 w-full rounded-lg border border-input bg-card px-3 text-base font-semibold tabular-nums text-foreground"
            />
            {totalBudgetLimit > 0 && (
              <button
                type="button"
                onClick={() => setEstimatedIncome(String(totalBudgetLimit))}
                className="rounded-lg py-1 text-left text-sm font-medium text-primary hover:underline"
              >
                Gunakan total limit anggaran ({formatRupiah(totalBudgetLimit)})
              </button>
            )}
            {error && (
              <p role="alert" className="text-sm text-expense">
                {error}
              </p>
            )}
          </div>

          <StatRow
            className="border-t border-border pt-4"
            items={[
              { label: 'Pokok 50%', value: formatRupiah(preview?.needsTarget ?? 0) },
              { label: 'Keinginan 30%', value: formatRupiah(preview?.wantsTarget ?? 0) },
              { label: 'Tabungan 20%', value: formatRupiah(preview?.savingsTarget ?? 0) },
            ]}
          />

          <div className="flex items-center justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Batal
            </Button>
            <Button type="submit" disabled={saving} className="shadow-none">
              {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {saving ? 'Menyimpan...' : 'Simpan target'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
