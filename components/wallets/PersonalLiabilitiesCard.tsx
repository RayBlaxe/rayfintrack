'use client'

import { useState, useEffect } from 'react'
import { Plus, CheckCircle2, Trash2 } from 'lucide-react'
import { PersonalLiability, Account } from '@/types'
import { Meter } from '@/components/shared/Meter'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useConfirmDelete } from '@/components/wallets/useConfirmDelete'
import { walletName } from '@/components/wallets/walletDisplay'
import { formatRupiah } from '@/lib/formatters'
import { getPersonalLiabilities, fetchPersonalLiabilities, deletePersonalLiability } from '@/lib/liabilities'
import { PayLiabilityModal } from './PayLiabilityModal'
import { AddLiabilityModal } from './AddLiabilityModal'
import { subscribeToRefresh } from '@/lib/realtimeEvents'
import { useAuth } from '@/context/AuthContext'

interface Props {
  accounts: Account[]
  onRefreshAccounts?: () => void
}

function DeleteButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-expense/10 hover:text-expense md:h-9 md:w-9"
    >
      <Trash2 className="h-4 w-4" aria-hidden="true" />
    </button>
  )
}

function paidPercent(item: PersonalLiability): number {
  if (!(item.principal_amount > 0)) return 0
  return ((item.principal_amount - item.remaining_amount) / item.principal_amount) * 100
}

export function PersonalLiabilitiesCard({ accounts, onRefreshAccounts }: Props) {
  const { user } = useAuth()
  const userId = user?.id
  const [liabilities, setLiabilities] = useState<PersonalLiability[]>([])
  const [loading, setLoading] = useState(true)
  const [payingLiability, setPayingLiability] = useState<PersonalLiability | null>(null)
  const [isAddOpen, setIsAddOpen] = useState(false)
  const { requestDelete, confirmDialog } = useConfirmDelete()

  const reload = async () => {
    try {
      const data = await fetchPersonalLiabilities()
      setLiabilities(data)
    } catch {
      setLiabilities(getPersonalLiabilities(userId))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!userId) return
    setLiabilities(getPersonalLiabilities(userId))
    reload()
    const unsub = subscribeToRefresh(reload)
    return unsub
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId])

  const activeList = liabilities.filter(l => l.status === 'ACTIVE' && l.remaining_amount > 0)
  const paidList = liabilities.filter(l => l.status === 'PAID' || l.remaining_amount === 0)
  const totalActiveDebt = activeList.reduce((s, l) => s + l.remaining_amount, 0)
  const isEmpty = liabilities.length === 0

  const deleteActive = (item: PersonalLiability) =>
    requestDelete({
      title: 'Hapus catatan pinjaman?',
      description: `Sisa utang ${formatRupiah(item.remaining_amount)} ke ${item.creditor_name} tidak akan dilacak lagi. Pembayaran yang sudah tercatat di Transaksi dan saldo dompet tidak berubah. Tindakan ini tidak bisa dibatalkan.`,
      successMessage: 'Catatan pinjaman dihapus',
      run: async () => {
        await deletePersonalLiability(item.id)
        await reload()
        onRefreshAccounts?.()
      },
    })

  const deletePaid = (item: PersonalLiability) =>
    requestDelete({
      title: 'Hapus riwayat pinjaman?',
      description: `Riwayat pinjaman lunas ${formatRupiah(item.principal_amount)} dari ${item.creditor_name} akan hilang. Pembayaran yang sudah tercatat di Transaksi dan saldo dompet tidak berubah. Tindakan ini tidak bisa dibatalkan.`,
      successMessage: 'Riwayat pinjaman dihapus',
      run: async () => {
        await deletePersonalLiability(item.id)
        await reload()
      },
    })

  return (
    <>
      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-4 md:px-5">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-foreground">Utang & pinjaman personal</h2>
            {!isEmpty && (
              <p className="mt-0.5 text-sm text-muted-foreground">
                Total terutang{' '}
                <span className="font-semibold tabular-nums text-foreground">{formatRupiah(totalActiveDebt)}</span>
              </p>
            )}
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => setIsAddOpen(true)}
            aria-label="Catat pinjaman"
            className="h-11 shrink-0 rounded-lg px-3 shadow-none md:h-9"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Pinjaman
          </Button>
        </div>

        {isEmpty && loading ? (
          <div aria-busy="true" aria-label="Memuat pinjaman" className="space-y-3 px-4 py-4 md:px-5">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-1.5 w-full" />
          </div>
        ) : isEmpty ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground md:px-5">
            Belum ada catatan utang personal.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {activeList.map((item) => {
              const paid = paidPercent(item)
              return (
                <li key={item.id} className="space-y-3 px-4 py-4 md:px-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{item.creditor_name}</p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground" title={item.notes || item.title}>
                        {item.notes || item.title}
                      </p>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <p className="text-sm font-semibold text-expense">{formatRupiah(item.remaining_amount)}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">dari {formatRupiah(item.principal_amount)}</p>
                    </div>
                  </div>

                  <Meter value={paid} label={`Pinjaman ${item.creditor_name} terbayar`} />

                  <div className="flex items-center justify-between gap-3">
                    <p className="min-w-0 text-xs text-muted-foreground">
                      <span className="block truncate">
                        Jatuh tempo{' '}
                        <span className="font-medium text-warning">{item.due_date_label || 'belum diatur'}</span>
                      </span>
                      <span className="mt-0.5 block truncate tabular-nums">
                        {Math.round(paid)}% terbayar
                        {item.source_account && `, bayar dari ${walletName(item.source_account)}`}
                      </span>
                    </p>
                    <div className="flex shrink-0 items-center gap-1">
                      <DeleteButton
                        label={`Hapus pinjaman ${item.creditor_name}`}
                        onClick={() => deleteActive(item)}
                      />
                      <Button
                        type="button"
                        onClick={() => setPayingLiability(item)}
                        aria-label={`Bayar pinjaman ${item.creditor_name}`}
                        className="h-11 rounded-lg px-4 shadow-none md:h-9"
                      >
                        Bayar
                      </Button>
                    </div>
                  </div>
                </li>
              )
            })}

            {paidList.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 px-4 py-2 md:px-5">
                <div className="flex min-w-0 items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-income" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="truncate text-sm text-muted-foreground">{item.creditor_name}</p>
                    <p className="truncate text-xs tabular-nums text-muted-foreground">
                      Lunas, {formatRupiah(item.principal_amount)}
                    </p>
                  </div>
                </div>
                <DeleteButton
                  label={`Hapus riwayat pinjaman ${item.creditor_name}`}
                  onClick={() => deletePaid(item)}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <PayLiabilityModal
        liability={payingLiability}
        accounts={accounts}
        open={!!payingLiability}
        onClose={() => setPayingLiability(null)}
        onSuccess={() => {
          reload()
          onRefreshAccounts?.()
        }}
      />

      <AddLiabilityModal
        accounts={accounts}
        open={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        onCreated={() => {
          reload()
          onRefreshAccounts?.()
        }}
      />

      {confirmDialog}
    </>
  )
}
