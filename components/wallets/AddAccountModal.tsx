'use client'

import React, { useState } from 'react'
import { Loader2, Plus } from 'lucide-react'
import { BankLogo } from '@/components/shared/BankLogo'
import { FIELD_CLASS, FormDialog, FormError, FormField, LABEL_CLASS } from '@/components/shared/FormDialog'
import { Button } from '@/components/ui/button'
import { walletName, walletType } from '@/components/wallets/walletDisplay'
import { getAccountTypeLabel, isDebtAccountName } from '@/lib/bankThemes'
import { friendlyTransactionError } from '@/lib/errorMessages'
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

const DEFAULT_CARD_NAME = 'KARTU KREDIT'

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
  const isCard = selectedPreset === 'KARTU_KREDIT'
  const typedName = customName.trim().toUpperCase()
  // The untouched card name maps to the preset key other screens know.
  const effectiveName =
    isCustom || (isCard && typedName !== DEFAULT_CARD_NAME) ? typedName : selectedPreset
  const isDebt = isCard || isDebtAccountName(effectiveName)
  // Debt is asked for as a positive amount and stored as a negative balance.
  const enteredBalance = Number(balance) || 0
  const openingBalance = isDebt ? -Math.abs(enteredBalance) : enteredBalance

  const handleSelectPreset = (key: string) => {
    setSelectedPreset(key)
    setError('')
    if (key === 'KARTU_KREDIT') {
      setCustomName(DEFAULT_CARD_NAME)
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

    // Wallet type comes from the name, so a card must be recognizable by it.
    if (isCard && !isDebtAccountName(effectiveName)) {
      setError('Nama kartu harus memuat kata "Kredit" atau "Card" supaya dihitung sebagai utang')
      return
    }

    setLoading(true)
    setError('')
    try {
      await insertAccount({
        account_name: effectiveName,
        current_balance: openingBalance,
      })
      triggerRefresh()
      setSelectedPreset('BCA')
      setCustomName('')
      setBalance('')
      onCreated()
      onClose()
    } catch (err) {
      setError(friendlyTransactionError(err, 'Gagal menambahkan dompet'))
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
          <legend className={LABEL_CLASS}>Bank / layanan</legend>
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
        {(isCustom || isCard) && (
          <FormField label={isCard ? 'Nama kartu' : 'Nama dompet / bank'}>
            <input
              type="text"
              value={customName}
              onChange={(e) => {
                setCustomName(e.target.value)
                if (error) setError('')
              }}
              placeholder={isCard ? 'Contoh: KARTU KREDIT BCA' : 'Contoh: BANK BTN, PERMATA, LINKAJA'}
              className={cn(FIELD_CLASS, 'uppercase')}
              required
            />
          </FormField>
        )}

        <FormField
          label={isDebt ? 'Saldo terutang saat ini (Rp, 0 jika lunas)' : 'Saldo awal (Rp)'}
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
            <p className="truncate text-sm font-semibold text-foreground">
              {effectiveName ? walletName(effectiveName) : 'Dompet baru'}
            </p>
            <p className="text-xs text-muted-foreground">{getAccountTypeLabel(walletType(effectiveName))}</p>
          </div>
          <p
            className={cn(
              'shrink-0 text-sm font-semibold tabular-nums',
              openingBalance < 0 ? 'text-expense' : 'text-foreground'
            )}
          >
            {formatRupiah(openingBalance)}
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
