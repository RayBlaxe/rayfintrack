'use client'

import React, { useState, useEffect } from 'react'
import { Plus, CheckCircle2, Trash2 } from 'lucide-react'
import { PersonalLiability, Account } from '@/types'
import { Button } from '@/components/ui/button'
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

export function PersonalLiabilitiesCard({ accounts, onRefreshAccounts }: Props) {
  const { user } = useAuth()
  const userId = user?.id
  const [liabilities, setLiabilities] = useState<PersonalLiability[]>([])
  const [payingLiability, setPayingLiability] = useState<PersonalLiability | null>(null)
  const [isAddOpen, setIsAddOpen] = useState(false)

  const reload = async () => {
    try {
      const data = await fetchPersonalLiabilities()
      setLiabilities(data)
    } catch {
      setLiabilities(getPersonalLiabilities(userId))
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

  return (
    <>
      <section className="overflow-hidden rounded-xl border border-border bg-card">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-4 md:px-5">
          <div>
            <h2 className="text-base font-semibold text-foreground">Utang & pinjaman personal</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Total terutang{' '}
              <span className="font-semibold tabular-nums text-foreground">{formatRupiah(totalActiveDebt)}</span>
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => setIsAddOpen(true)}
            className="h-11 shrink-0 rounded-lg px-3 shadow-none md:h-9"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Pinjaman
          </Button>
        </div>

        {/* Content */}
        <div className="divide-y divide-border">
          {activeList.length === 0 && paidList.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground md:px-5">
              Tidak ada catatan utang personal aktif.
            </p>
          ) : (
            <>
              {/* Active Debts */}
              {activeList.map((item) => (
                <div key={item.id} className="space-y-3 px-4 py-4 md:px-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground">{item.creditor_name}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{item.notes || item.title}</p>
                      <p className="mt-0.5 text-xs font-medium text-warning">
                        {item.due_date_label || 'Jatuh tempo'}
                      </p>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <p className="text-sm font-semibold text-foreground">{formatRupiah(item.remaining_amount)}</p>
                      {item.principal_amount !== item.remaining_amount && (
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          dari {formatRupiah(item.principal_amount)}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs text-muted-foreground">
                      Bayar dari {item.source_account || 'BCA'}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={async () => {
                          if (confirm(`Hapus catatan pinjaman "${item.creditor_name}"?`)) {
                            await deletePersonalLiability(item.id)
                            reload()
                            onRefreshAccounts?.()
                          }
                        }}
                        type="button"
                        className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-expense/10 hover:text-expense md:h-9 md:w-9"
                        title="Hapus pinjaman"
                        aria-label={`Hapus pinjaman ${item.creditor_name}`}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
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
                </div>
              ))}

              {/* Paid Debts */}
              {paidList.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 px-4 py-2 md:px-5">
                  <div className="flex min-w-0 items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-income" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="truncate text-sm text-muted-foreground">
                        {item.creditor_name} - {item.title}
                      </p>
                      <p className="text-xs tabular-nums text-muted-foreground">
                        Lunas, {formatRupiah(item.principal_amount)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      if (confirm(`Hapus riwayat pinjaman ${item.creditor_name}?`)) {
                        await deletePersonalLiability(item.id)
                        reload()
                      }
                    }}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-expense/10 hover:text-expense md:h-9 md:w-9"
                    title="Hapus riwayat"
                    aria-label={`Hapus riwayat pinjaman ${item.creditor_name}`}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </>
          )}
        </div>
      </section>

      {/* Pay Liability Modal */}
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

      {/* Add Liability Modal */}
      <AddLiabilityModal
        accounts={accounts}
        open={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        onCreated={() => {
          reload()
          onRefreshAccounts?.()
        }}
      />
    </>
  )
}
