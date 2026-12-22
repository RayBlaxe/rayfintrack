'use client'

import { useState, useMemo } from 'react'
import { motion } from 'framer-motion'
import { RealtimeProvider } from '@/components/dashboard/RealtimeProvider'
import { NetWorthHero } from '@/components/wallets/NetWorthHero'
import { AccountGroup } from '@/components/wallets/AccountGroup'
import { useAccounts } from '@/hooks/useAccounts'
import { useAssets } from '@/hooks/useAssets'
import { useHistoricalMonthlyExpense } from '@/hooks/useHistoricalMonthlyExpense'
import { PageHeader } from '@/components/shared/PageHeader'
import { EmptyState, ErrorBanner, WalletsSkeleton } from '@/components/shared/StateFeedback'
import { Button } from '@/components/ui/button'
import { ASSET_TYPE_LABELS, ASSET_TYPE_COLORS, ASSET_TYPE_ORDER } from '@/lib/constants'
import { getBankTheme, type BankTheme } from '@/lib/bankThemes'
import { formatRupiahCompact } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { Landmark, Pencil, Plus, Trash2, Wallet } from 'lucide-react'
import { AddAssetModal } from '@/components/wallets/AddAssetModal'
import { EditAssetModal } from '@/components/wallets/EditAssetModal'
import { AddAccountModal } from '@/components/wallets/AddAccountModal'
import { EditAccountModal } from '@/components/wallets/EditAccountModal'
import { ReconcileBalanceModal } from '@/components/wallets/ReconcileBalanceModal'
import { PersonalLiabilitiesCard } from '@/components/wallets/PersonalLiabilitiesCard'
import { deleteAsset } from '@/lib/queries'
import { triggerRefresh } from '@/lib/realtimeEvents'
import { Asset, Account } from '@/types'

type Tab = 'all' | 'liquid' | 'asset' | 'debt'

const TABS: { key: Tab; label: string }[] = [
  { key: 'all',    label: 'Semua' },
  { key: 'liquid', label: 'Dompet' },
  { key: 'asset',  label: 'Aset' },
  { key: 'debt',   label: 'Utang' },
]

/** Wallet sections grouped by instrument type, in display order. */
const LIQUID_GROUPS: { key: string; title: string; types: BankTheme['type'][] }[] = [
  { key: 'bank',    title: 'Bank',     types: ['BANK'] },
  { key: 'ewallet', title: 'E-wallet', types: ['E_WALLET'] },
  { key: 'cash',    title: 'Tunai',    types: ['CASH'] },
  { key: 'voucher', title: 'Voucher',  types: ['VOUCHER'] },
  { key: 'other',   title: 'Lainnya',  types: ['OTHER'] },
]

const LIQUID_TYPES: BankTheme['type'][] = ['BANK', 'E_WALLET', 'CASH', 'VOUCHER', 'OTHER']
const INVESTMENT_TYPES: BankTheme['type'][] = ['INVESTMENT']
const DEBT_TYPES: BankTheme['type'][] = ['CREDIT_CARD', 'PAYLATER']

export default function WalletsPage() {
  const [tab, setTab] = useState<Tab>('all')
  const [assetModalOpen, setAssetModalOpen] = useState(false)
  const [addAccountOpen, setAddAccountOpen] = useState(false)
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null)
  const [editingAccount, setEditingAccount] = useState<Account | null>(null)
  const [reconcilingAccount, setReconcilingAccount] = useState<Account | null>(null)

  const { accounts, loading: accLoading, error: accError, refetch: refetchAccounts } = useAccounts()
  const { assets, loading: assetsLoading, error: assetsError, refetch: refetchAssets } = useAssets()
  const {
    avgMonthlyExpense: historicalAvgExpense,
    hasHistory: hasExpenseHistory,
    loading: historyLoading,
  } = useHistoricalMonthlyExpense(3)
  // Net worth needs accounts + assets, runway needs the expense history. Wait for
  // all of them so no partial total or false empty state is ever shown.
  const pageLoading = accLoading || assetsLoading || historyLoading

  const liquidAccounts = useMemo(
    () => accounts.filter((a) => LIQUID_TYPES.includes(getBankTheme(a.account_name).type)),
    [accounts]
  )

  const assetsByType = useMemo(() => {
    const map: Record<string, typeof assets> = {}
    for (const a of assets) {
      if (!map[a.asset_type]) map[a.asset_type] = []
      map[a.asset_type].push(a)
    }
    return map
  }, [assets])

  const orderedAssetTypes = useMemo(() => {
    const known = ASSET_TYPE_ORDER.filter((type) => (assetsByType[type]?.length ?? 0) > 0)
    const extra = Object.keys(assetsByType).filter((type) => !ASSET_TYPE_ORDER.includes(type))
    return [...known, ...extra]
  }, [assetsByType])

  async function handleDeleteAsset(id: string, name: string) {
    if (confirm(`Hapus aset "${name}"?`)) {
      await deleteAsset(id)
      triggerRefresh()
      refetchAssets()
    }
  }

  return (
    <RealtimeProvider>
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Dompet"
          description="Rekening, aset, dan utang dalam satu tempat"
          actions={
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAssetModalOpen(true)}
                className="h-11 rounded-lg shadow-none md:h-10"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Aset
              </Button>
              <Button
                type="button"
                onClick={() => setAddAccountOpen(true)}
                className="h-11 rounded-lg shadow-none md:h-10"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Rekening baru
              </Button>
            </>
          }
        />

        {(accError || assetsError) && (
          <ErrorBanner
            message={accError || assetsError || 'Terjadi kesalahan saat memuat data.'}
            onRetry={() => {
              refetchAccounts()
              refetchAssets()
            }}
          />
        )}

        {pageLoading ? (
          <WalletsSkeleton />
        ) : (
          <NetWorthHero
            accounts={accounts}
            assets={assets}
            avgMonthlyExpense={hasExpenseHistory ? historicalAvgExpense : null}
          />
        )}

        {/* Filter chips. The negative margin lets the row scroll to the screen edge. */}
        <div className="scrollbar-hide -mx-4 flex gap-2 overflow-x-auto px-4 py-1 md:mx-0 md:px-1">
          {TABS.map(t => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              aria-pressed={tab === t.key}
              className={cn(
                'h-11 shrink-0 whitespace-nowrap rounded-lg border px-4 text-sm font-medium transition-colors md:h-9',
                tab === t.key
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-card text-muted-foreground hover:bg-surface-2 hover:text-foreground'
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Account groups */}
        <div className="flex flex-col gap-4">
          {!pageLoading && (tab === 'all' || tab === 'liquid') && (liquidAccounts.length > 0 || !accError) && (
            liquidAccounts.length > 0 ? (
              LIQUID_GROUPS.map((group) => (
                <AccountGroup
                  key={group.key}
                  title={group.title}
                  accounts={accounts}
                  types={group.types}
                  onSelectAccount={setEditingAccount}
                />
              ))
            ) : (
              <EmptyState
                className="rounded-xl border border-border bg-card"
                icon={Wallet}
                title="Belum ada rekening atau dompet"
                description="Tambahkan dompet pertama supaya kamu bisa mencatat transaksi dan memantau saldo."
                action={
                  <Button
                    type="button"
                    onClick={() => setAddAccountOpen(true)}
                    className="h-11 rounded-lg shadow-none"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Tambah rekening pertama
                  </Button>
                }
              />
            )
          )}

          {(tab === 'all' || tab === 'debt') && (
            <>
              {/* Interactive Personal Liabilities Tracker */}
              <PersonalLiabilitiesCard accounts={accounts} onRefreshAccounts={refetchAccounts} />

              <AccountGroup
                title="Kartu kredit & paylater"
                accounts={accounts}
                types={DEBT_TYPES}
                onSelectAccount={setEditingAccount}
              />
            </>
          )}

          {/* Investment wallet accounts (RDN) live under Aset */}
          {!pageLoading && (tab === 'all' || tab === 'asset') && (
            <AccountGroup
              title="Investasi (RDN)"
              accounts={accounts}
              types={INVESTMENT_TYPES}
              onSelectAccount={setEditingAccount}
            />
          )}

          {/* Assets */}
          {!pageLoading && (tab === 'all' || tab === 'asset') && orderedAssetTypes.map((type) => {
            const items = assetsByType[type]
            return (
            <section key={type} className="overflow-hidden rounded-xl border border-border bg-card">
              <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-4 md:px-5">
                <div className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: ASSET_TYPE_COLORS[type] }}
                  />
                  <h2 className="text-base font-semibold text-foreground">{ASSET_TYPE_LABELS[type] ?? type}</h2>
                </div>
                <span className="text-sm text-muted-foreground">{items.length} aset</span>
              </div>
              <div className="divide-y divide-border px-4 md:px-5">
                {items.map((a, i) => (
                  <motion.div
                    key={a.id}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.05 }}
                    className="flex items-center justify-between gap-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-foreground">{a.asset_name}</p>
                        {a.status && a.status !== 'AKTIF' && (
                          <span className="shrink-0 text-xs font-medium text-warning">{a.status}</span>
                        )}
                      </div>
                      {a.notes && <p className="mt-0.5 text-xs text-muted-foreground">{a.notes}</p>}
                    </div>
                    <div className="flex shrink-0 items-center">
                      <p className="mr-2 text-sm font-semibold tabular-nums text-foreground">{formatRupiahCompact(a.value)}</p>
                      <button
                        type="button"
                        onClick={() => setEditingAsset(a)}
                        className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground md:h-9 md:w-9"
                        title="Edit aset"
                        aria-label={`Edit aset ${a.asset_name}`}
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteAsset(a.id, a.asset_name)}
                        className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-expense/10 hover:text-expense md:h-9 md:w-9"
                        title="Hapus aset"
                        aria-label={`Hapus aset ${a.asset_name}`}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </motion.div>
                ))}
              </div>
            </section>
            )
          })}

          {!pageLoading && !assetsError && assets.length === 0 && (tab === 'all' || tab === 'asset') && (
            <EmptyState
              className="rounded-xl border border-border bg-card"
              icon={Landmark}
              title="Belum ada data aset"
              description="Catat investasi, properti, tabungan emas, dan lainnya."
              action={
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setAssetModalOpen(true)}
                  className="h-11 rounded-lg shadow-none"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Tambah aset pertama
                </Button>
              }
            />
          )}
        </div>
      </div>

      {/* Add Account Modal */}
      <AddAccountModal
        open={addAccountOpen}
        onClose={() => setAddAccountOpen(false)}
        existingAccountNames={accounts.map(a => a.account_name)}
        onCreated={refetchAccounts}
      />

      {/* Edit Account Modal */}
      <EditAccountModal
        account={editingAccount}
        open={!!editingAccount}
        onClose={() => setEditingAccount(null)}
        onSaved={refetchAccounts}
      />

      {/* Add Asset Modal */}
      <AddAssetModal
        open={assetModalOpen}
        onClose={() => setAssetModalOpen(false)}
        onCreated={refetchAssets}
      />

      {/* Edit Asset Modal */}
      <EditAssetModal
        asset={editingAsset}
        open={!!editingAsset}
        onClose={() => setEditingAsset(null)}
        onSaved={refetchAssets}
      />

      {/* Reconcile Account Balance Modal */}
      <ReconcileBalanceModal
        account={reconcilingAccount}
        open={!!reconcilingAccount}
        onClose={() => setReconcilingAccount(null)}
        onSaved={refetchAccounts}
      />
    </RealtimeProvider>
  )
}
