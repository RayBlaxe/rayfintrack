'use client'

import React, { useState } from 'react'
import { Loader2, Plus } from 'lucide-react'
import { BankLogo } from '@/components/shared/BankLogo'
import { FIELD_CLASS, FormDialog, FormError, FormField } from '@/components/shared/FormDialog'
import { Button } from '@/components/ui/button'
import { getBankTheme, getAccountTypeLabel } from '@/lib/bankThemes'
import { insertAccount } from '@/lib/queries'
import { triggerRefresh } from '@/lib/realtimeEvents'
import { formatRupiah } from '@/lib/formatters'
import { cn } from '@/lib/utils'

interface Props {
  open: boolean
  onClose: () => void
  existingAccountNames: string[]
  onCreated: () => void
}

const PRESET_OPTIONS = [
  { key: 'BCA', label: 'BCA', category: 'BANK' },
  { key: 'MANDIRI', label: 'Mandiri', category: 'BANK' },
  { key: 'BNI', label: 'BNI', category: 'BANK' },
  { key: 'BRI', label: 'BRI', category: 'BANK' },
  { key: 'SEABANK', label: 'SeaBank', category: 'BANK' },
  { key: 'JAGO', label: 'Bank Jago', category: 'BANK' },
  { key: 'CIMB_NIAGA', label: 'CIMB Niaga', category: 'BANK' },
  { key: 'CIMB_OCTO_PAY', label: 'CIMB OCTO Pay', category: 'E_WALLET' },
  { key: 'BSI', label: 'BSI Syariah', category: 'BANK' },
  { key: 'GOPAY', label: 'GoPay', category: 'E_WALLET' },
  { key: 'SHOPEEPAY', label: 'ShopeePay', category: 'E_WALLET' },
  { key: 'SPAYLATER', label: 'SPayLater (Shopee)', category: 'PAYLATER' },
  { key: 'DANA', label: 'DANA', category: 'E_WALLET' },
  { key: 'OVO', label: 'OVO', category: 'E_WALLET' },
  { key: 'CASH', label: 'Tunai (Cash)', category: 'CASH' },
  { key: 'VOUCHER_MAP', label: 'Voucher MAP', category: 'VOUCHER' },
  { key: 'KARTU_KREDIT', label: 'Kartu Kredit', category: 'CREDIT_CARD' },
]

function presetClass(active: boolean) {
  return cn(
    'flex min-w-0 flex-col items-center justify-center gap-1.5 rounded-lg border p-2 text-center text-xs text-foreground transition-colors',
    active ? 'border-primary bg-primary/10 font-semibold' : 'border-border hover:bg-surface-2'
  )
}

export function AddAccountModal({
  open,
  onClose,
  existingAccountNames,
  onCreated,
}: Props) {
  const [selectedPreset, setSelectedPreset] = useState('BCA')
  const [customName, setCustomName] = useState('')
  const [balance, setBalance] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const isCustom = selectedPreset === 'CUSTOM'
  const effectiveName = isCustom ? customName.trim().toUpperCase() : selectedPreset
  const theme = getBankTheme(effectiveName || 'BCA')

  const handleSelectPreset = (key: string) => {
    setSelectedPreset(key)
    setError('')
    if (key === 'KARTU_KREDIT') {
      setCustomName('KARTU KREDIT')
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!effectiveName) {
      setError('Nama akun atau bank wajib diisi')
      return
    }

    if (existingAccountNames.map(n => n.toUpperCase()).includes(effectiveName)) {
      setError(`Akun dengan nama "${effectiveName}" sudah ada di dompet kamu`)
      return
    }

    const numBalance = Number(balance) || 0

    setLoading(true)
    setError('')
    try {
      await insertAccount({
        account_name: effectiveName,
        current_balance: numBalance,
      })
      triggerRefresh()
      onCreated()
      onClose()
    } catch (err: any) {
      setError(err?.message || 'Gagal menambahkan dompet')
    } finally {
      setLoading(false)
    }
  }

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      busy={loading}
      title="Tambah rekening / dompet"
      description="Pilih bank, e-wallet, atau kartu kredit"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-foreground">Bank / layanan</legend>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {PRESET_OPTIONS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => handleSelectPreset(p.key)}
                aria-pressed={selectedPreset === p.key}
                className={presetClass(selectedPreset === p.key)}
              >
                <BankLogo name={p.key} size="sm" />
                <span className="w-full truncate">{p.label}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => setSelectedPreset('CUSTOM')}
              aria-pressed={isCustom}
              className={presetClass(isCustom)}
            >
              <Plus className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
              Lainnya
            </button>
          </div>
        </fieldset>

        {/* Custom Name input if 'CUSTOM' or 'KARTU_KREDIT' */}
        {(isCustom || selectedPreset === 'KARTU_KREDIT') && (
          <FormField label="Nama dompet / bank">
            <input
              type="text"
              value={customName}
              onChange={(e) => {
                setCustomName(e.target.value)
                if (error) setError('')
              }}
              placeholder="Contoh: BANK BTN, PERMATA, LINKAJA"
              className={cn(FIELD_CLASS, 'uppercase')}
              required
            />
          </FormField>
        )}

        <FormField
          label={
            selectedPreset === 'KARTU_KREDIT' ? 'Saldo terutang saat ini (Rp, 0 jika lunas)' : 'Saldo awal (Rp)'
          }
        >
          <input
            type="number"
            step="1"
            placeholder="0"
            value={balance}
            onChange={(e) => {
              setBalance(e.target.value)
              if (error) setError('')
            }}
            className={cn(FIELD_CLASS, 'font-semibold tabular-nums')}
          />
        </FormField>

        {/* What will be added */}
        <div className="flex items-center gap-3 border-t border-border pt-4">
          <BankLogo name={effectiveName || 'BCA'} size="md" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-foreground">{theme.label || effectiveName}</p>
            <p className="text-xs text-muted-foreground">{getAccountTypeLabel(theme.type)}</p>
          </div>
          <p className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
            {formatRupiah(Number(balance) || 0)}
          </p>
        </div>

        <FormError message={error} />

        <Button type="submit" disabled={loading} className="h-11 w-full shadow-none">
          {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {loading ? 'Menyimpan...' : 'Tambahkan ke dompet'}
        </Button>
      </form>
    </FormDialog>
  )
}
