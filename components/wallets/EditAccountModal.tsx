'use client'

import React, { useState, useEffect } from 'react'
import { Loader2 } from 'lucide-react'
import { Account } from '@/types'
import { FIELD_CLASS, FormDialog, FormError, FormField } from '@/components/shared/FormDialog'
import { Button } from '@/components/ui/button'
import { walletName } from '@/components/wallets/walletDisplay'
import { friendlyTransactionError } from '@/lib/errorMessages'
import { renameAccount } from '@/lib/queries'
import { triggerRefresh } from '@/lib/realtimeEvents'
import { cn } from '@/lib/utils'

interface Props {
  account: Account | null
  open: boolean
  onClose: () => void
  onSaved: () => void
}

export function EditAccountModal({ account, open, onClose, onSaved }: Props) {
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (account) {
      setName(account.account_name)
      setError('')
    }
  }, [account])

  if (!account) return null

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) {
      setError('Nama akun atau bank wajib diisi')
      return
    }

    setLoading(true)
    setError('')
    try {
      await renameAccount(account!.id, name)
      triggerRefresh()
      onSaved()
      onClose()
    } catch (err) {
      setError(friendlyTransactionError(err, 'Gagal mengubah dompet'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      busy={loading}
      title="Edit rekening"
      description={`Ubah nama ${walletName(account.account_name)}. Untuk mengubah saldo, pakai Kalibrasi saldo.`}
    >
      <form onSubmit={handleUpdate} className="space-y-4">
        <FormField
          label="Nama akun / rekening"
          hint="Jenis dan logo dompet mengikuti nama ini. Transaksi lama tetap memakai nama sebelumnya."
        >
          <input
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              if (error) setError('')
            }}
            className={cn(FIELD_CLASS, 'uppercase')}
            required
          />
        </FormField>

        <FormError message={error} />

        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={loading} className="h-11">
            Batal
          </Button>
          <Button type="submit" disabled={loading} className="h-11 shadow-none">
            {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {loading ? 'Menyimpan...' : 'Simpan perubahan'}
          </Button>
        </div>
      </form>
    </FormDialog>
  )
}
