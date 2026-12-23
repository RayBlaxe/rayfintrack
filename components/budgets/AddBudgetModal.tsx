'use client'

import React, { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { insertBudget } from '@/lib/queries'
import { triggerRefresh } from '@/lib/realtimeEvents'
import { friendlyTransactionError } from '@/lib/errorMessages'
import { formatRupiah, formatRupiahCompact } from '@/lib/formatters'
import { useCategories } from '@/hooks/useCategories'
import { isCategoryAllowedForFlow } from '@/lib/categoryBuckets'
import { FIELD_CLASS, FormDialog, FormError, FormField } from '@/components/shared/FormDialog'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface Props {
  open: boolean
  onClose: () => void
  monthYear: string
  /** The month as shown to the user, e.g. "Desember 2026". */
  monthLabel: string
  existingCategories: string[]
  onCreated: () => void
}

export function AddBudgetModal({
  open,
  onClose,
  monthYear,
  monthLabel,
  existingCategories,
  onCreated,
}: Props) {
  const { categories, emojiMap } = useCategories()
  const [selectedCategory, setSelectedCategory] = useState('')
  const [limitAmount, setLimitAmount] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Top-level spending categories that aren't already budgeted this month
  const availableCategories = categories.filter(
    (c) => !c.parent_category && isCategoryAllowedForFlow(c.name, 'EXPENSE') && !existingCategories.includes(c.name)
  )

  React.useEffect(() => {
    if (open) {
      if (availableCategories.length > 0) {
        setSelectedCategory(availableCategories[0].name)
      } else {
        setSelectedCategory('')
      }
      setLimitAmount('')
      setError('')
    }
  }, [open, existingCategories.length])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const numLimit = Number(limitAmount)
    if (!selectedCategory) {
      setError('Pilih kategori yang akan dianggarkan')
      return
    }
    if (isNaN(numLimit) || numLimit <= 0) {
      setError('Limit anggaran harus lebih dari 0')
      return
    }

    setLoading(true)
    setError('')
    try {
      await insertBudget({
        month_year: monthYear,
        category: selectedCategory,
        limit_amount: numLimit,
      })
      triggerRefresh()
      onCreated()
      onClose()
    } catch (err) {
      setError(friendlyTransactionError(err, 'Gagal menambahkan anggaran kategori'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      busy={loading}
      title="Tambah anggaran"
      description={`Batas belanja satu kategori untuk ${monthLabel}`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {availableCategories.length === 0 ? (
          <p className="text-sm text-warning">Semua kategori utama sudah memiliki anggaran di bulan ini.</p>
        ) : (
          <FormField label="Kategori">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className={FIELD_CLASS}
            >
              {availableCategories.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.emoji || emojiMap[c.name] || '📦'} {c.name}
                </option>
              ))}
            </select>
          </FormField>
        )}

        <div>
          <FormField label="Limit anggaran (Rp)">
            <input
              type="number"
              min="1000"
              step="1000"
              placeholder="Contoh: 1000000"
              value={limitAmount}
              onChange={(e) => {
                setLimitAmount(e.target.value)
                if (error) setError('')
              }}
              className={cn(FIELD_CLASS, 'font-semibold tabular-nums')}
              required
            />
          </FormField>
          <div className="mt-2 flex flex-wrap gap-2">
            {[300000, 500000, 1000000, 2000000].map((amt) => (
              <Button
                key={amt}
                type="button"
                variant="outline"
                onClick={() => setLimitAmount(String(amt))}
                aria-label={`Atur ke ${formatRupiah(amt)}`}
                className="h-11 rounded-lg px-3 tabular-nums shadow-none md:h-9"
              >
                {formatRupiahCompact(amt)}
              </Button>
            ))}
          </div>
        </div>

        <FormError message={error} />

        <Button
          type="submit"
          disabled={loading || availableCategories.length === 0}
          className="h-11 w-full rounded-lg shadow-none"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {loading ? 'Menyimpan...' : 'Simpan anggaran'}
        </Button>
      </form>
    </FormDialog>
  )
}
