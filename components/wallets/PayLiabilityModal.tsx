'use client'

import React, { useState, useEffect, useMemo } from 'react'
import { Loader2 } from 'lucide-react'
import { PersonalLiability, Account } from '@/types'
import { FIELD_CLASS, FormDialog, FormError, FormField } from '@/components/shared/FormDialog'
import { Button } from '@/components/ui/button'
import { ACCOUNT_LABELS } from '@/lib/constants'
import { isDebtAccountName } from '@/lib/bankThemes'
import { formatRupiah } from '@/lib/formatters'
import { payPersonalLiability } from '@/lib/liabilities'
import { cn } from '@/lib/utils'

interface Props {
  liability: PersonalLiability | null
  accounts: Account[]
  open: boolean
  onClose: () => void
  onSuccess: () => void
}

export function PayLiabilityModal({ liability, accounts, open, onClose, onSuccess }: Props) {
  const [sourceAccount, setSourceAccount] = useState<string>('')
  const [amount, setAmount] = useState<string>('')
  const [paymentDate, setPaymentDate] = useState<string>('')
  const [notes, setNotes] = useState<string>('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // The user's real wallets that can pay a debt (cards / pay-later excluded)
  const payableAccounts = useMemo(
    () => accounts.filter(a => !isDebtAccountName(a.account_name)),
    [accounts]
  )
  // The debt's own wallet when the user still has it, else their first one
  const defaultSource: string =
    (payableAccounts.find(a => a.account_name === liability?.source_account) ?? payableAccounts[0])
      ?.account_name ?? ''

  useEffect(() => {
    if (liability) {
      setAmount(String(liability.remaining_amount))
      setSourceAccount(defaultSource)
      setPaymentDate(new Date().toISOString().slice(0, 10))
      setNotes('')
      setError('')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liability])

  // Keep the selection on a wallet that exists (wallets can load or change after
  // opening), so the dropdown never shows a different wallet than gets charged.
  useEffect(() => {
    if (!liability || payableAccounts.some(a => a.account_name === sourceAccount)) return
    setSourceAccount(defaultSource)
  }, [liability, payableAccounts, sourceAccount, defaultSource])

  if (!liability) return null

  const selectedAcc = accounts.find(a => a.account_name === sourceAccount)

  async function handlePay(e: React.FormEvent) {
    e.preventDefault()
    const numAmount = Number(amount)
    if (isNaN(numAmount) || numAmount <= 0) {
      setError('Nominal pembayaran harus lebih dari 0')
      return
    }

    if (numAmount > liability!.remaining_amount) {
      setError(`Nominal pembayaran melebihi sisa utang (${formatRupiah(liability!.remaining_amount)})`)
      return
    }

    if (!payableAccounts.some(a => a.account_name === sourceAccount)) {
      setError(
        payableAccounts.length === 0
          ? 'Belum ada rekening untuk membayar. Tambahkan dompet dulu di halaman Dompet.'
          : 'Rekening sumber tidak valid. Pilih salah satu dompet kamu.'
      )
      return
    }

    setLoading(true)
    setError('')
    try {
      await payPersonalLiability(liability!.id, numAmount, sourceAccount, paymentDate, notes)
      onSuccess()
      onClose()
    } catch (err: any) {
      setError(err?.message || 'Gagal memproses pelunasan utang')
    } finally {
      setLoading(false)
    }
  }

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      busy={loading}
      title={`Bayar utang ke ${liability.creditor_name}`}
      description={`Sisa ${formatRupiah(liability.remaining_amount)}, jatuh tempo ${liability.due_date_label || 'belum diatur'}`}
    >
      <form onSubmit={handlePay} className="space-y-4">
        <FormField
          label="Rekening sumber"
          hint={selectedAcc ? `Saldo tersedia ${formatRupiah(selectedAcc.current_balance)}` : undefined}
        >
          <select
            value={sourceAccount}
            onChange={e => setSourceAccount(e.target.value)}
            className={FIELD_CLASS}
          >
            {payableAccounts.length === 0 && <option value="">Belum ada rekening</option>}
            {payableAccounts.map(acc => (
              <option key={acc.id} value={acc.account_name}>
                {ACCOUNT_LABELS[acc.account_name] ?? acc.account_name} (Saldo: {formatRupiah(acc.current_balance)})
              </option>
            ))}
          </select>
        </FormField>

        <div>
          <FormField label="Nominal pembayaran (Rp)">
            <input
              type="number"
              required
              min="1"
              max={liability.remaining_amount}
              value={amount}
              onChange={e => setAmount(e.target.value)}
              className={cn(FIELD_CLASS, 'font-semibold tabular-nums')}
            />
          </FormField>
          <button
            type="button"
            onClick={() => setAmount(String(liability.remaining_amount))}
            className="mt-1 rounded-lg py-1 text-sm font-medium text-primary hover:underline"
          >
            Lunasi penuh
          </button>
        </div>

        <FormField label="Tanggal pembayaran">
          <input
            type="date"
            required
            value={paymentDate}
            onChange={e => setPaymentDate(e.target.value)}
            className={cn(FIELD_CLASS, 'tabular-nums')}
          />
        </FormField>

        <FormError message={error} />

        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={loading} className="h-11">
            Batal
          </Button>
          <Button type="submit" disabled={loading} className="h-11 shadow-none">
            {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {loading ? 'Memproses...' : 'Bayar & potong saldo'}
          </Button>
        </div>
      </form>
    </FormDialog>
  )
}
