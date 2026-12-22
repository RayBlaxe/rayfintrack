'use client'

import { useMemo, useState } from 'react'
import { Landmark, Plus, Wallet } from 'lucide-react'
import { RealtimeProvider } from '@/components/dashboard/RealtimeProvider'
import { PageHeader } from '@/components/shared/PageHeader'
import { EmptyState, ErrorBanner, WalletsSkeleton } from '@/components/shared/StateFeedback'
import { Button } from '@/components/ui/button'
import { AddAccountModal } from '@/components/wallets/AddAccountModal'
import { AddAssetModal } from '@/components/wallets/AddAssetModal'
import { AssetSection } from '@/components/wallets/AssetSection'
import { EditAccountModal } from '@/components/wallets/EditAccountModal'
import { EditAssetModal } from '@/components/wallets/EditAssetModal'
import { NetWorthHero } from '@/components/wallets/NetWorthHero'
import { PersonalLiabilitiesCard } from '@/components/wallets/PersonalLiabilitiesCard'
import { ReconcileBalanceModal } from '@/components/wallets/ReconcileBalanceModal'
import { useConfirmDelete } from '@/components/wallets/useConfirmDelete'
import { walletName, walletType } from '@/components/wallets/walletDisplay'
import { WalletSection, type WalletActions } from '@/components/wallets/WalletSection'
import { useAccounts } from '@/hooks/useAccounts'
import { useAssets } from '@/hooks/useAssets'
import { useHistoricalMonthlyExpense } from '@/hooks/useHistoricalMonthlyExpense'
import type { BankTheme } from '@/lib/bankThemes'
import { formatRupiah } from '@/lib/formatters'
import { deleteAccount, deleteAsset } from '@/lib/queries'
import { triggerRefresh } from '@/lib/realtimeEvents'
import { cn } from '@/lib/utils'
import type { Account, Asset } from '@/types'

type Tab = 'all' | 'liquid' | 'asset' | 'debt'

const TABS: { key: Tab; label: string }[] = [
  { key: 'all',    label: 'Semua' },
  { key: 'liquid', label: 'Dompet' },
  { key: 'asset',  label: 'Aset' },
  { key: 'debt',   label: 'Utang' },
]

type WalletGroup = { title: string; type: BankTheme['type'] }

/** Wallets grouped by instrument type, in display order. */
const LIQUID_GROUPS: WalletGroup[] = [
  { title: 'Bank',     type: 'BANK' },
  { title: 'E-wallet', type: 'E_WALLET' },
  { title: 'Tunai',    type: 'CASH' },
  { title: 'Voucher',  type: 'VOUCHER' },
  { title: 'Lainnya',  type: 'OTHER' },
]
const DEBT_GROUPS: WalletGroup[] = [
  { title: 'Kartu kredit', type: 'CREDIT_CARD' },
  { title: 'Paylater',     type: 'PAYLATER' },
]
const INVESTMENT_GROUPS: WalletGroup[] = [{ title: 'RDN', type: 'INVESTMENT' }]

function groupWallets(accounts: Account[], groups: WalletGroup[]) {
  return groups.map(({ title, type }) => ({
    title,
    accounts: accounts.filter((a) => walletType(a.account_name) === type),
  }))
}

export default function WalletsPage() {
  const [tab, setTab] = useState<Tab>('all')
  const [assetModalOpen, setAssetModalOpen] = useState(false)
  const [addAccountOpen, setAddAccountOpen] = useState(false)
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null)
  const [editingAccount, setEditingAccount] = useState<Account | null>(null)
  const [reconcilingAccount, setReconcilingAccount] = useState<Account | null>(null)
  const { requestDelete, confirmDialog } = useConfirmDelete()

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
  // After a failed first load a total would be wrong, so show only the error.
  const totalsKnown = !(accError && accounts.length === 0) && !(assetsError && assets.length === 0)

  const liquidGroups = useMemo(() => groupWallets(accounts, LIQUID_GROUPS), [accounts])
  const debtGroups = useMemo(() => groupWallets(accounts, DEBT_GROUPS), [accounts])
  const investmentGroups = useMemo(() => groupWallets(accounts, INVESTMENT_GROUPS), [accounts])
  const hasLiquid = liquidGroups.some((group) => group.accounts.length > 0)

  const showLiquid = tab === 'all' || tab === 'liquid'
  const showDebt = tab === 'all' || tab === 'debt'
  const showAssets = tab === 'all' || tab === 'asset'

  const walletActions: WalletActions = {
    onReconcile: setReconcilingAccount,
    onEdit: setEditingAccount,
    onDelete: (account) =>
      requestDelete({
        title: `Hapus ${walletName(account.account_name)}?`,
        description: `Saldo ${formatRupiah(account.current_balance)} tidak lagi dihitung di kekayaan bersih. Transaksi lamanya tetap tersimpan di halaman Transaksi. Tindakan ini tidak bisa dibatalkan.`,
        successMessage: 'Dompet dihapus',
        run: async () => {
          await deleteAccount(account.id)
          triggerRefresh()
        },
      }),
  }

  const confirmDeleteAsset = (asset: Asset) =>
    requestDelete({
      title: `Hapus ${asset.asset_name}?`,
      description: `Aset senilai ${formatRupiah(asset.value)} beserta catatannya akan hilang. Kalau aset ini sudah dijual, ubah statusnya jadi Terjual lewat Edit supaya riwayatnya tetap ada. Tindakan ini tidak bisa dibatalkan.`,
      successMessage: 'Aset dihapus',
      run: async () => {
        await deleteAsset(asset.id)
        triggerRefresh()
      },
    })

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
                Tambah aset
              </Button>
              <Button
                type="button"
                onClick={() => setAddAccountOpen(true)}
                className="h-11 rounded-lg shadow-none md:h-10"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Tambah dompet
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

        {/* Filter chips. The negative margin lets the row scroll to the screen edge. */}
        <div
          role="group"
          aria-label="Tampilkan"
          className="scrollbar-hide -mx-4 flex gap-2 overflow-x-auto px-4 py-1 md:mx-0 md:px-1"
        >
          {TABS.map((t) => (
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

        {pageLoading ? (
          <WalletsSkeleton />
        ) : (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            <div
              className={cn(
                'flex min-w-0 flex-col gap-6',
                // The wallets tab has nothing for the second column.
                tab === 'liquid' ? 'lg:col-span-12' : 'lg:col-span-7'
              )}
            >
              {totalsKnown && (
                <NetWorthHero
                  accounts={accounts}
                  assets={assets}
                  avgMonthlyExpense={hasExpenseHistory ? historicalAvgExpense : null}
                />
              )}

              {showLiquid && <WalletSection title="Rekening & dompet" groups={liquidGroups} {...walletActions} />}

              {showLiquid && !hasLiquid && !accError && (
                <EmptyState
                  className="rounded-xl border border-border bg-card"
                  icon={Wallet}
                  title="Belum ada rekening atau dompet"
                  description="Tambahkan dompet pertama supaya kamu bisa mencatat transaksi dan memantau saldo."
                  action={
                    <Button
                      type="button"
                      onClick={() => setAddAccountOpen(true)}
                      className="h-11 rounded-lg shadow-none md:h-10"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      Tambah dompet pertama
                    </Button>
                  }
                />
              )}
            </div>

            {(showDebt || showAssets) && (
              <div className="flex min-w-0 flex-col gap-6 lg:col-span-5">
                {showDebt && (
                  <>
                    <WalletSection title="Kartu kredit & paylater" groups={debtGroups} {...walletActions} />
                    <PersonalLiabilitiesCard accounts={accounts} onRefreshAccounts={refetchAccounts} />
                  </>
                )}

                {showAssets && (
                  <>
                    {/* Investment wallets (RDN) hold cash but belong with the assets */}
                    <WalletSection title="Investasi (RDN)" groups={investmentGroups} {...walletActions} />
                    <AssetSection assets={assets} onEdit={setEditingAsset} onDelete={confirmDeleteAsset} />
                    {assets.length === 0 && !assetsError && (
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
                            className="h-11 rounded-lg shadow-none md:h-10"
                          >
                            <Plus className="h-4 w-4" aria-hidden="true" />
                            Tambah aset pertama
                          </Button>
                        }
                      />
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <AddAccountModal
        open={addAccountOpen}
        onClose={() => setAddAccountOpen(false)}
        existingAccountNames={accounts.map((a) => a.account_name)}
        onCreated={refetchAccounts}
      />
      <EditAccountModal
        account={editingAccount}
        open={!!editingAccount}
        onClose={() => setEditingAccount(null)}
        onSaved={refetchAccounts}
      />
      <ReconcileBalanceModal
        account={reconcilingAccount}
        open={!!reconcilingAccount}
        onClose={() => setReconcilingAccount(null)}
        onSaved={refetchAccounts}
      />
      <AddAssetModal open={assetModalOpen} onClose={() => setAssetModalOpen(false)} onCreated={refetchAssets} />
      <EditAssetModal
        asset={editingAsset}
        open={!!editingAsset}
        onClose={() => setEditingAsset(null)}
        onSaved={refetchAssets}
      />
      {confirmDialog}
    </RealtimeProvider>
  )
}
