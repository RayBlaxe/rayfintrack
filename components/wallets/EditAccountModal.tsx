'use client'

import React, { useState, useEffect } from 'react'
import { Loader2, Trash2 } from 'lucide-react'
import { Account } from '@/types'
import { FIELD_CLASS, FormDialog, FormError, FormField } from '@/components/shared/FormDialog'
import { Button } from '@/components/ui/button'
import { updateAccount, deleteAccount } from '@/lib/queries'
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
  const [balance, setBalance] = useState('')
  const [loading, setLoading] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (account) {
      setName(account.account_name)
      setBalance(String(account.current_balance))
      setError('')
    }
  }, [account])

  if (!account) return null

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault()
    const numBalance = Number(balance)
    if (isNaN(numBalance)) {
      setError('Saldo harus berupa angka')
      return
    }

    setLoading(true)
    setError('')
    try {
      // Only write the balance when the user edited it: a rename must not put
      // back the balance that was loaded when this modal opened.
      const openedBalance = Number(account!.current_balance)
      await updateAccount(account!.id, {
        account_name: name.trim().toUpperCase(),
        balance:
          numBalance !== openedBalance ? { from: openedBalance, to: numBalance } : undefined,
      })
      triggerRefresh()
      onSaved()
      onClose()
    } catch (err: any) {
      setError(err?.message || 'Gagal mengubah dompet')
      // Reload wallets so reopening after a balance conflict shows fresh data.
      triggerRefresh('accounts')
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete() {
    if (!confirm(`Hapus rekening "${account!.account_name}" dari dompet kamu?`)) {
      return
    }

    setDeleting(true)
    setError('')
    try {
      await deleteAccount(account!.id)
      triggerRefresh()
      onSaved()
      onClose()
    } catch (err: any) {
      setError(err?.message || 'Gagal menghapus dompet')
    } finally {
      setDeleting(false)
    }
  }

  const busy = loading || deleting

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      busy={busy}
      title="Kelola rekening"
      description="Ubah nama atau kalibrasi saldo riil"
    >
      <form onSubmit={handleUpdate} className="space-y-4">
        <FormField label="Nama akun / rekening">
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

        <FormField
          label="Saldo riil (Rp)"
          hint="Kalibrasi saldo jika ada selisih bunga, admin bank, atau kas fisik."
        >
          <input
            type="number"
            step="1"
            value={balance}
            onChange={(e) => {
              setBalance(e.target.value)
              if (error) setError('')
            }}
            className={cn(FIELD_CLASS, 'font-semibold tabular-nums')}
            required
          />
        </FormField>

        <FormError message={error} />

        <div className="flex gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={handleDelete}
            disabled={busy}
            className="h-11 text-expense hover:bg-expense/10"
          >
            {deleting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            )}
            Hapus
          </Button>
          <Button type="submit" disabled={busy} className="h-11 flex-1 shadow-none">
            {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {loading ? 'Menyimpan...' : 'Simpan perubahan'}
          </Button>
        </div>
      </form>
    </FormDialog>
  )
}
