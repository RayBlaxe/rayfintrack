'use client'

import React, { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Account } from '@/types'
import { FIELD_CLASS, FormDialog, FormError, FormField } from '@/components/shared/FormDialog'
import { Button } from '@/components/ui/button'
import { ACCOUNT_LABELS } from '@/lib/constants'
import { addPersonalLiability } from '@/lib/liabilities'
import { cn } from '@/lib/utils'

interface Props {
  accounts: Account[]
  open: boolean
  onClose: () => void
  onCreated: () => void
}

export function AddLiabilityModal({ accounts, open, onClose, onCreated }: Props) {
  const [creditorName, setCreditorName] = useState('')
  const [amount, setAmount] = useState('')
  const [dueDateLabel, setDueDateLabel] = useState('Saat Gajian')
  const [sourceAccount, setSourceAccount] = useState('BCA')
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Always a wallet the user has, so the saved value matches the one shown.
  const selectedAccount: string = accounts.some(a => a.account_name === sourceAccount)
    ? sourceAccount
    : accounts[0]?.account_name ?? ''

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    const numAmount = Number(amount)
    if (isNaN(numAmount) || numAmount <= 0) {
      setError('Nominal pinjaman harus berupa angka lebih dari 0')
      return
    }

    setLoading(true)
    setError('')
    try {
      await addPersonalLiability(
        creditorName,
        `Pinjaman dari ${creditorName}`,
        numAmount,
        dueDateLabel,
        selectedAccount,
        notes
      )
      setCreditorName('')
      setAmount('')
      setNotes('')
      onCreated()
      onClose()
    } catch (err: any) {
      setError(err?.message || 'Gagal mencatat utang personal')
    } finally {
      setLoading(false)
    }
  }

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      busy={loading}
      title="Catat pinjaman personal"
      description="Utang ke teman, kolega, atau keluarga"
    >
      <form onSubmit={handleCreate} className="space-y-4">
        <FormField label="Nama pemberi pinjaman">
          <input
            type="text"
            required
            value={creditorName}
            onChange={e => setCreditorName(e.target.value)}
            placeholder="Budi, Mas Dimas, Teman Kantor..."
            className={FIELD_CLASS}
          />
        </FormField>

        <FormField label="Nominal pinjaman (Rp)">
          <input
            type="number"
            required
            min="1"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            placeholder="100000"
            className={cn(FIELD_CLASS, 'font-semibold tabular-nums')}
          />
        </FormField>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Jatuh tempo">
            <input
              type="text"
              value={dueDateLabel}
              onChange={e => setDueDateLabel(e.target.value)}
              placeholder="Saat Gajian / 25 Nov"
              className={FIELD_CLASS}
            />
          </FormField>

          <FormField label="Rekening masuk">
            <select
              value={selectedAccount}
              onChange={e => setSourceAccount(e.target.value)}
              className={FIELD_CLASS}
            >
              {accounts.length === 0 && <option value="">Belum ada rekening</option>}
              {accounts.map(acc => (
                <option key={acc.id} value={acc.account_name}>
                  {ACCOUNT_LABELS[acc.account_name] ?? acc.account_name}
                </option>
              ))}
            </select>
          </FormField>
        </div>

        <FormField label="Catatan (opsional)">
          <input
            type="text"
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Dana talangan servis motor, dll."
            className={FIELD_CLASS}
          />
        </FormField>

        <FormError message={error} />

        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={loading} className="h-11">
            Batal
          </Button>
          <Button type="submit" disabled={loading} className="h-11 shadow-none">
            {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {loading ? 'Menyimpan...' : 'Simpan pinjaman'}
          </Button>
        </div>
      </form>
    </FormDialog>
  )
}
