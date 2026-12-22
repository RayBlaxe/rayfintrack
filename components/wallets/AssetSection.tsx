'use client'

import { useMemo } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import type { Asset, AssetStatus } from '@/types'
import { ExpandableRow } from '@/components/wallets/ExpandableRow'
import { ASSET_TYPE_LABELS, ASSET_TYPE_ORDER } from '@/lib/constants'
import { computeNetWorth } from '@/lib/financialEngine'
import { formatRupiah, formatRupiahCompact } from '@/lib/formatters'
import { cn } from '@/lib/utils'

const STATUS_BADGE: Record<AssetStatus, { label: string; className: string }> = {
  AKTIF: { label: 'Aktif', className: 'bg-income/10 text-income' },
  TERJUAL: { label: 'Terjual', className: 'bg-surface-2 text-muted-foreground' },
  DILIKUIDASI: { label: 'Dilikuidasi', className: 'bg-warning/10 text-warning' },
}

function assetStatus(asset: Asset): AssetStatus {
  return asset.status ?? 'AKTIF'
}

/** Owned assets first, then by type. Unknown types go last. */
function compareAssets(a: Asset, b: Asset): number {
  const rank = (asset: Asset) => {
    const type = ASSET_TYPE_ORDER.indexOf(asset.asset_type)
    return (assetStatus(asset) === 'AKTIF' ? 0 : 100) + (type === -1 ? ASSET_TYPE_ORDER.length : type)
  }
  return rank(a) - rank(b)
}

interface Props {
  assets: Asset[]
  onEdit: (asset: Asset) => void
  onDelete: (asset: Asset) => void
}

export function AssetSection({ assets, onEdit, onDelete }: Props) {
  const sorted = useMemo(() => [...assets].sort(compareAssets), [assets])
  if (assets.length === 0) return null

  // Same figure as the hero: only owned assets that aren't already in a wallet.
  const { assetValue } = computeNetWorth([], assets)

  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-4 md:px-5">
        <h2 className="min-w-0 text-base font-semibold text-foreground">Aset</h2>
        <p className="flex shrink-0 items-center gap-2 text-sm tabular-nums">
          <span className="text-muted-foreground">{assets.length} aset</span>
          <span className="font-semibold text-foreground">{formatRupiahCompact(assetValue)}</span>
        </p>
      </div>
      <ul className="divide-y divide-border">
        {sorted.map((asset) => {
          const status = assetStatus(asset)
          const owned = status === 'AKTIF'
          const badge = STATUS_BADGE[status]
          const tone = owned ? 'text-foreground' : 'text-muted-foreground'
          return (
            <ExpandableRow
              key={asset.id}
              title={asset.asset_name}
              titleClassName={tone}
              badge={
                <span className={cn('shrink-0 rounded-md px-1.5 py-0.5 text-xs font-medium', badge.className)}>
                  {badge.label}
                </span>
              }
              meta={[
                ASSET_TYPE_LABELS[asset.asset_type] ?? asset.asset_type,
                asset.account_id ? 'Sudah termasuk di saldo dompet' : null,
                asset.notes,
              ]
                .filter(Boolean)
                .join(' · ')}
              amount={formatRupiah(Number(asset.value) || 0)}
              amountClassName={tone}
              actions={[
                { label: 'Edit', icon: Pencil, onClick: () => onEdit(asset) },
                { label: 'Hapus', icon: Trash2, onClick: () => onDelete(asset), destructive: true },
              ]}
            />
          )
        })}
      </ul>
    </section>
  )
}
