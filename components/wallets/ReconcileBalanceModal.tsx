'use client'

import React, { useState, useEffect } from 'react'
import { Loader2 } from 'lucide-react'
import { FIELD_CLASS, FormDialog, FormError, FormField } from '@/components/shared/FormDialog'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Account } from '@/types'
import { ACCOUNT_LABELS } from '@/lib/constants'
import { formatRupiah } from '@/lib/formatters'
import { reconcileAccountBalance } from '@/lib/queries'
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

  const label = ACCOUNT_LABELS[account.account_name] ?? account.account_name

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    const num = Number(newBalance)
    if (isNaN(num)) {
      setError('Masukkan angka saldo yang valid')
      return
    }

    setLoading(true)
    setError('')
    try {
      await reconcileAccountBalance(account!.account_name, num)
      triggerRefresh()
      onSaved()
      onClose()
    } catch (err: any) {
      setError(err?.message || 'Gagal mengkalibrasi saldo akun')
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
      description={`${label}, tercatat ${formatRupiah(account.current_balance)}`}
    >
      <form onSubmit={handleSave} className="space-y-4">
        <FormField
          label="Saldo riil baru (Rp)"
          hint="Gunakan ini jika ada selisih fisik kas/bank dengan catatan, tanpa membuat transaksi baru."
        >
          <input
            type="number"
            required
            value={newBalance}
            onChange={e => setNewBalance(e.target.value)}
            className={cn(FIELD_CLASS, 'font-semibold tabular-nums')}
          />
        </FormField>

        <FormError message={error} />

        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={loading} className="h-11">
            Batal
          </Button>
          <Button type="submit" disabled={loading} className="h-11 shadow-none">
            {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {loading ? 'Menyimpan...' : 'Simpan saldo'}
          </Button>
        </div>
      </form>
    </FormDialog>
  )
}
