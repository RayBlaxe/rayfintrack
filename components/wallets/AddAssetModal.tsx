'use client'

import React, { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { AssetType } from '@/types'
import { FIELD_CLASS, FormDialog, FormError, FormField } from '@/components/shared/FormDialog'
import { Button } from '@/components/ui/button'
import { ASSET_TYPE_OPTION_LABELS, ASSET_TYPE_ORDER } from '@/lib/constants'
import { friendlyTransactionError } from '@/lib/errorMessages'
import { insertAsset } from '@/lib/queries'
import { triggerRefresh } from '@/lib/realtimeEvents'
import { cn } from '@/lib/utils'

interface Props {
  open: boolean
  onClose: () => void
  onCreated: () => void
}

export function AddAssetModal({ open, onClose, onCreated }: Props) {
  const [assetName, setAssetName] = useState('')
  const [assetType, setAssetType] = useState<AssetType>('INVESTASI')
  const [value, setValue] = useState('')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const numericValue = parseFloat(value)
    if (!assetName.trim() || isNaN(numericValue) || numericValue < 0) {
      setError('Masukkan nama aset dan nilai yang valid.')
      return
    }

    setSaving(true)
    setError('')
    try {
      await insertAsset({
        asset_name: assetName.trim(),
        asset_type: assetType,
        value: numericValue,
        notes: notes.trim() || null,
      })
      triggerRefresh()
      setAssetName('')
      setValue('')
      setNotes('')
      onCreated()
      onClose()
    } catch (err) {
      setError(friendlyTransactionError(err, 'Gagal menyimpan aset'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      busy={saving}
      title="Tambah aset"
      description="Saham, investasi, deposito, atau barang berharga"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField label="Tipe aset">
          <select
            value={assetType}
            onChange={(e) => setAssetType(e.target.value as AssetType)}
            className={FIELD_CLASS}
          >
            {ASSET_TYPE_ORDER.map((type) => (
              <option key={type} value={type}>
                {ASSET_TYPE_OPTION_LABELS[type]}
              </option>
            ))}
          </select>
        </FormField>

        <FormField label="Nama aset">
          <input
            type="text"
            required
            value={assetName}
            onChange={(e) => setAssetName(e.target.value)}
            placeholder="Contoh: Saham BBCA, Emas Antam, MacBook Pro"
            className={FIELD_CLASS}
          />
        </FormField>

        <FormField label="Nilai / estimasi harga (Rp)">
          <input
            type="number"
            required
            min="0"
            step="any"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="15000000"
            className={cn(FIELD_CLASS, 'font-semibold tabular-nums')}
          />
        </FormField>

        <FormField label="Catatan (opsional)">
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Contoh: investasi jangka panjang"
            className={FIELD_CLASS}
          />
        </FormField>

        <FormError message={error} />

        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={saving} className="h-11">
            Batal
          </Button>
          <Button type="submit" disabled={saving} className="h-11 shadow-none">
            {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {saving ? 'Menyimpan...' : 'Simpan aset'}
          </Button>
        </div>
      </form>
    </FormDialog>
  )
}
