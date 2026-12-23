'use client'

import React, { useState, useEffect } from 'react'
import { Loader2 } from 'lucide-react'
import { FIELD_CLASS, FormDialog, FormError, FormField } from '@/components/shared/FormDialog'
import { Button } from '@/components/ui/button'
import { walletName } from '@/components/wallets/walletDisplay'
import { cn } from '@/lib/utils'
import { Account } from '@/types'
import { isDebtAccountName } from '@/lib/bankThemes'
import { friendlyTransactionError } from '@/lib/errorMessages'
import { formatRupiah } from '@/lib/formatters'
import { RECONCILE_CATEGORY, reconcileAccountBalance } from '@/lib/queries'
import { triggerRefresh } from '@/lib/realtimeEvents'

interface Props {
  account: Account | null
  open: boolean
  onClose: () => void
  onSaved: () => void
}

export function ReconcileBalanceModal({ account, open, onClose, onSaved }: Props) {
  const [newBalance, setNewBalance] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (account) {
      setNewBalance(String(account.current_balance || 0))
      setError('')
    }
  }, [account])

  if (!account) return null

  const target = newBalance.trim() === '' ? NaN : Number(newBalance)
  const difference = Number.isNaN(target) ? 0 : target - (Number(account.current_balance) || 0)

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (Number.isNaN(target)) {
      setError('Masukkan angka saldo yang valid')
      return
    }

    setLoading(true)
    setError('')
    try {
      await reconcileAccountBalance(account!, target)
      triggerRefresh()
      onSaved()
      onClose()
    } catch (err) {
      setError(friendlyTransactionError(err, 'Gagal mengkalibrasi saldo akun'))
      // Reload wallets so reopening after a balance conflict shows fresh data.
      triggerRefresh('accounts')
    } finally {
      setLoading(false)
    }
  }

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      busy={loading}
      title="Kalibrasi saldo"
      description={`${walletName(account.account_name)}, tercatat ${formatRupiah(account.current_balance)}`}
    >
      <form onSubmit={handleSave} className="space-y-4">
        <FormField
          label="Saldo riil sekarang (Rp)"
          hint={
            isDebtAccountName(account.account_name)
              ? 'Tulis utang sebagai angka negatif, misalnya -500000. Isi 0 kalau sudah lunas.'
              : 'Isi sesuai saldo di aplikasi bank atau uang fisik kamu.'
          }
        >
          <input
            type="number"
            step="any"
            required
            value={newBalance}
            onChange={e => {
              setNewBalance(e.target.value)
              if (error) setError('')
            }}
            className={cn(FIELD_CLASS, 'font-semibold tabular-nums')}
          />
        </FormField>

        <p aria-live="polite" className="border-t border-border pt-4 text-sm text-muted-foreground">
          {difference === 0 ? (
            'Belum ada selisih dengan saldo tercatat.'
          ) : (
            <>
              Selisih{' '}
              <span className={cn('font-semibold tabular-nums', difference > 0 ? 'text-income' : 'text-expense')}>
                {difference > 0 ? '+' : '−'}
                {formatRupiah(Math.abs(difference))}
              </span>{' '}
              dicatat hari ini sebagai transaksi {difference > 0 ? 'pemasukan' : 'pengeluaran'} &quot;Penyesuaian
              saldo&quot; (kategori {difference > 0 ? RECONCILE_CATEGORY.INCOME : RECONCILE_CATEGORY.EXPENSE}). Saldo
              dompet berubah, tetapi tidak dihitung di laporan bulanan, anggaran, maupun 50/30/20.
            </>
          )}
        </p>

        <FormError message={error} />

        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={loading} className="h-11">
            Batal
          </Button>
          <Button type="submit" disabled={loading || difference === 0} className="h-11 shadow-none">
            {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {loading ? 'Menyimpan...' : 'Catat penyesuaian'}
          </Button>
        </div>
      </form>
    </FormDialog>
  )
}
