'use client'

import React, { useState, useMemo } from 'react'
import { Download, FileText, Table, FileSpreadsheet, Loader2 } from 'lucide-react'
import { Transaction } from '@/types'
import { exportCSV, exportExcel, exportPDF } from '@/lib/export'
import { showToast } from '@/components/ui/toast'
import { Button } from '@/components/ui/button'
import { FIELD_CLASS, FormDialog, FormError, FormField } from '@/components/shared/FormDialog'
import { cn } from '@/lib/utils'

interface Props {
  open: boolean
  onClose: () => void
  transactions: Transaction[]
  /** Result of the filters currently applied on the page, if any. */
  activeTransactions?: Transaction[]
  activeFilterLabel?: string
}

type PeriodType = 'monthly' | 'weekly' | 'yearly' | 'custom' | 'filtered'

const FORMAT_OPTIONS = [
  { id: 'excel', label: 'Excel', extension: '.xlsx', icon: FileSpreadsheet },
  { id: 'pdf', label: 'PDF', extension: '.pdf', icon: FileText },
  { id: 'csv', label: 'CSV', extension: '.csv', icon: Table },
] as const

function optionClass(active: boolean) {
  return cn(
    'rounded-lg border transition-colors',
    active
      ? 'border-primary bg-primary/10 text-primary'
      : 'border-border text-muted-foreground hover:bg-surface-2 hover:text-foreground'
  )
}

export function ExportModal({ open, onClose, transactions, activeTransactions, activeFilterLabel }: Props) {
  const [period, setPeriod] = useState<PeriodType>('monthly')
  const [format, setFormat] = useState<'csv' | 'excel' | 'pdf'>('excel')
  const [isExporting, setIsExporting] = useState(false)

  const today = useMemo(() => new Date(), [])
  const todayStr = useMemo(() => today.toISOString().slice(0, 10), [today])

  // Default 30 days ago for custom
  const thirtyDaysAgoStr = useMemo(() => {
    const d = new Date()
    d.setDate(d.getDate() - 30)
    return d.toISOString().slice(0, 10)
  }, [])

  const [startDate, setStartDate] = useState(thirtyDaysAgoStr)
  const [endDate, setEndDate] = useState(todayStr)

  const invalidRange =
    period === 'custom' && (!startDate || !endDate || startDate > endDate)

  const periodOptions: { id: PeriodType; label: string }[] = [
    { id: 'monthly', label: 'Bulan ini' },
    { id: 'weekly', label: '7 hari terakhir' },
    { id: 'yearly', label: 'Tahun ini' },
    { id: 'custom', label: 'Rentang kustom' },
  ]
  if (activeTransactions) {
    periodOptions.push({ id: 'filtered', label: 'Hasil filter aktif' })
  }

  // Filter transactions according to selected period
  const { filteredList, periodLabel } = useMemo(() => {
    const now = new Date()

    if (period === 'filtered') {
      return {
        filteredList: activeTransactions ?? [],
        periodLabel: activeFilterLabel
          ? `Filter aktif: ${activeFilterLabel}`
          : 'Sesuai filter yang aktif di halaman transaksi',
      }
    }

    if (period === 'weekly') {
      const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
      const minDate = sevenDaysAgo.toISOString().slice(0, 10)
      const list = transactions.filter(t => t.transaction_date >= minDate && t.transaction_date <= todayStr)
      return { filteredList: list, periodLabel: `7 Hari Terakhir (${minDate} s/d ${todayStr})` }
    }

    if (period === 'monthly') {
      const monthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
      const list = transactions.filter(t => t.transaction_date.startsWith(monthPrefix))
      const monthName = now.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })
      return { filteredList: list, periodLabel: `Bulan ${monthName}` }
    }

    if (period === 'yearly') {
      const yearPrefix = `${now.getFullYear()}-`
      const list = transactions.filter(t => t.transaction_date.startsWith(yearPrefix))
      return { filteredList: list, periodLabel: `Tahun ${now.getFullYear()}` }
    }

    // Custom
    if (!startDate || !endDate || startDate > endDate) {
      return { filteredList: [], periodLabel: 'Rentang tanggal tidak valid' }
    }
    const list = transactions.filter(t => t.transaction_date >= startDate && t.transaction_date <= endDate)
    return { filteredList: list, periodLabel: `${startDate} s/d ${endDate}` }
  }, [transactions, period, startDate, endDate, todayStr, activeTransactions, activeFilterLabel])

  const handleExport = async () => {
    setIsExporting(true)
    const baseName = `transaksi-${period}-${todayStr}`

    try {
      if (format === 'csv') {
        exportCSV(filteredList, `${baseName}.csv`)
      } else if (format === 'excel') {
        await exportExcel(filteredList, `${baseName}.xlsx`)
      } else if (format === 'pdf') {
        await exportPDF(filteredList, `${baseName}.pdf`, periodLabel)
      }
      onClose()
    } catch (e: any) {
      showToast(e?.message || 'Gagal mengekspor data', 'error')
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      busy={isExporting}
      title="Ekspor transaksi"
      description="Unduh catatan transaksi sebagai file"
    >
      <div className="space-y-4">
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-foreground">Periode</legend>
          <div className="grid grid-cols-2 gap-2">
            {periodOptions.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setPeriod(item.id)}
                aria-pressed={period === item.id}
                className={cn(optionClass(period === item.id), 'h-11 px-3 text-left text-sm font-medium')}
              >
                {item.label}
              </button>
            ))}
          </div>
        </fieldset>

        {period === 'custom' && (
          <div className="space-y-2">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label="Dari tanggal">
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className={cn(FIELD_CLASS, 'tabular-nums')}
                />
              </FormField>
              <FormField label="Sampai tanggal">
                <input
                  type="date"
                  value={endDate}
                  min={startDate || undefined}
                  onChange={(e) => setEndDate(e.target.value)}
                  className={cn(FIELD_CLASS, 'tabular-nums')}
                />
              </FormField>
            </div>
            <FormError
              message={invalidRange ? 'Tanggal mulai harus lebih awal atau sama dengan tanggal akhir.' : ''}
            />
          </div>
        )}

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-foreground">Format file</legend>
          <div className="grid grid-cols-3 gap-2">
            {FORMAT_OPTIONS.map(({ id, label, extension, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setFormat(id)}
                aria-pressed={format === id}
                className={cn(optionClass(format === id), 'flex flex-col items-center p-3')}
              >
                <Icon className="mb-1 h-5 w-5" aria-hidden="true" />
                <span className="text-sm font-medium">{label}</span>
                <span className="text-xs text-muted-foreground">{extension}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <div className="border-t border-border pt-4 text-sm">
          <div className="flex items-center justify-between gap-3">
            <span className="text-muted-foreground">Data terpilih</span>
            <span className="font-semibold tabular-nums text-foreground">{filteredList.length} transaksi</span>
          </div>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{periodLabel}</p>
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={isExporting} className="h-11">
            Batal
          </Button>
          <Button
            type="button"
            onClick={handleExport}
            disabled={isExporting || filteredList.length === 0 || invalidRange}
            className="h-11 shadow-none"
          >
            {isExporting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
            {isExporting ? 'Membuat file...' : `Unduh ${format.toUpperCase()}`}
          </Button>
        </div>
      </div>
    </FormDialog>
  )
}
