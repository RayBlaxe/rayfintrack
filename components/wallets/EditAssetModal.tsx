'use client'

import React, { useState, useEffect } from 'react'
import { Loader2 } from 'lucide-react'
import { Asset, AssetType, AssetStatus } from '@/types'
import { FIELD_CLASS, FormDialog, FormError, FormField } from '@/components/shared/FormDialog'
import { Button } from '@/components/ui/button'
import { updateAsset } from '@/lib/queries'
import { triggerRefresh } from '@/lib/realtimeEvents'
import { cn } from '@/lib/utils'

interface Props {
  asset: Asset | null
  open: boolean
  onClose: () => void
  onSaved: () => void
}

export function EditAssetModal({ asset, open, onClose, onSaved }: Props) {
  const [assetName, setAssetName] = useState('')
  const [assetType, setAssetType] = useState<AssetType>('INVESTASI')
  const [status, setStatus] = useState<AssetStatus>('AKTIF')
  const [value, setValue] = useState('')
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (asset) {
      setAssetName(asset.asset_name || '')
      setAssetType(asset.asset_type || 'INVESTASI')
      setStatus(asset.status || 'AKTIF')
      setValue(String(asset.value || 0))
      setNotes(asset.notes || '')
      setError('')
    }
  }, [asset])

  if (!asset) return null

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    const numVal = Number(value)
    if (isNaN(numVal) || numVal < 0) {
      setError('Nilai aset harus berupa angka valid (>= 0)')
      return
    }

    setLoading(true)
    setError('')
    try {
      await updateAsset(asset!.id, {
        asset_name: assetName.trim(),
        asset_type: assetType,
        status,
        value: numVal,
        notes: notes.trim() || null,
      })
      triggerRefresh()
      onSaved()
      onClose()
    } catch (err: any) {
      setError(err?.message || 'Gagal memperbarui data aset')
    } finally {
      setLoading(false)
    }
  }

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      busy={loading}
      title="Edit aset"
      description="Sesuaikan status dan nilai pasar terkini"
    >
      <form onSubmit={handleSave} className="space-y-4">
        <FormField label="Nama aset / portofolio">
          <input
            type="text"
            required
            value={assetName}
            onChange={e => setAssetName(e.target.value)}
            placeholder="Portofolio Saham BBCA, MacBook Pro..."
            className={FIELD_CLASS}
          />
        </FormField>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Tipe aset">
            <select
              value={assetType}
              onChange={e => setAssetType(e.target.value as AssetType)}
              className={FIELD_CLASS}
            >
              <option value="SAHAM">Saham (Portofolio Saham)</option>
              <option value="INVESTASI">Investasi (Reksadana/Kripto/Emas)</option>
              <option value="TETAP">Aset Tetap (Gadget/Barang)</option>
              <option value="LIKUID">Kas / Deposito</option>
            </select>
          </FormField>

          <FormField label="Status kepemilikan">
            <select
              value={status}
              onChange={e => setStatus(e.target.value as AssetStatus)}
              className={FIELD_CLASS}
            >
              <option value="AKTIF">Aktif</option>
              <option value="TERJUAL">Terjual</option>
              <option value="DILIKUIDASI">Dilikuidasi</option>
            </select>
          </FormField>
        </div>

        <FormField
          label="Nilai pasar terkini / nilai buku (Rp)"
          hint="Ubah untuk menyesuaikan perubahan harga atau memperbaiki salah input."
        >
          <input
            type="number"
            required
            min="0"
            value={value}
            onChange={e => setValue(e.target.value)}
            className={cn(FIELD_CLASS, 'font-semibold tabular-nums')}
          />
        </FormField>

        <FormField label="Catatan (opsional)">
          <input
            type="text"
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Misal: Saldo RDN Rp 0, saham ongoing..."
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
            {loading ? 'Menyimpan...' : 'Simpan perubahan'}
          </Button>
        </div>
      </form>
    </FormDialog>
  )
}
