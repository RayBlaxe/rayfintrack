'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { FIELD_CLASS, FormDialog, FormField } from '@/components/shared/FormDialog'
import { DailyBudgetSettings } from '@/hooks/useDailyBudgetSettings'
import { formatRupiah } from '@/lib/formatters'
import { cn } from '@/lib/utils'

interface Props {
  open: boolean
  onClose: () => void
  settings: DailyBudgetSettings
  onSave: (newSettings: Partial<DailyBudgetSettings>) => void
}

export function DailyBudgetModal({ open, onClose, settings, onSave }: Props) {
  const [foodLimit, setFoodLimit] = useState(settings.foodDailyLimit.toString())
  const [generalLimit, setGeneralLimit] = useState(settings.generalDailyLimit.toString())
  const [useAuto, setUseAuto] = useState(settings.useAutoGeneral)

  useEffect(() => {
    if (open) {
      setFoodLimit(settings.foodDailyLimit.toString())
      setGeneralLimit(settings.generalDailyLimit.toString())
      setUseAuto(settings.useAutoGeneral)
    }
  }, [open, settings])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const foodNum = parseFloat(foodLimit.replace(/[^0-9.]/g, '')) || 50000
    const generalNum = parseFloat(generalLimit.replace(/[^0-9.]/g, '')) || 150000

    onSave({
      foodDailyLimit: foodNum,
      generalDailyLimit: generalNum,
      useAutoGeneral: useAuto,
    })
    onClose()
  }

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title="Target harian"
      description="Batas belanja per hari untuk makanan dan total"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <FormField label="Makanan & minuman per hari (Rp)">
            <input
              type="number"
              min="0"
              step="5000"
              value={foodLimit}
              onChange={(e) => setFoodLimit(e.target.value)}
              className={cn(FIELD_CLASS, 'font-semibold tabular-nums')}
              placeholder="50000"
            />
          </FormField>
          <div className="mt-2 grid grid-cols-4 gap-1.5">
            {[35000, 50000, 75000, 100000].map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setFoodLimit(amt.toString())}
                aria-label={`Atur ke ${formatRupiah(amt)}`}
                className="h-9 rounded-lg border border-border text-xs font-medium tabular-nums text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
              >
                {amt / 1000}rb
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3 border-t border-border pt-4">
          <label className="flex items-center justify-between gap-3">
            <span>
              <span className="block text-sm font-medium text-foreground">Hitung target total otomatis</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                Sisa anggaran bulanan dikurangi tagihan, dibagi sisa hari.
              </span>
            </span>
            <Switch checked={useAuto} onCheckedChange={setUseAuto} />
          </label>

          {!useAuto && (
            <FormField label="Target total per hari (Rp)">
              <input
                type="number"
                min="0"
                step="10000"
                value={generalLimit}
                onChange={(e) => setGeneralLimit(e.target.value)}
                className={cn(FIELD_CLASS, 'font-semibold tabular-nums')}
                placeholder="150000"
              />
            </FormField>
          )}
        </div>

        <Button type="submit" className="h-11 w-full shadow-none">
          Simpan target harian
        </Button>
      </form>
    </FormDialog>
  )
}
