'use client'

import { useState, useMemo } from 'react'
import Link from 'next/link'
import { HealthScore } from '@/components/dashboard/HealthScore'
import { PageHeader } from '@/components/shared/PageHeader'
import { ErrorBanner, ProfileStatsSkeleton } from '@/components/shared/StateFeedback'
import { ThemeToggle } from '@/components/shared/ThemeToggle'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useAuth } from '@/context/AuthContext'
import { useAccounts } from '@/hooks/useAccounts'
import { useTransactions } from '@/hooks/useTransactions'
import { useBudgets } from '@/hooks/useBudgets'
import { useAssets } from '@/hooks/useAssets'
import { useDashboardMetrics } from '@/hooks/useDashboardMetrics'
import { useUserSettings } from '@/hooks/useUserSettings'
import { useCategories } from '@/hooks/useCategories'
import { useHistoricalMonthlyExpense } from '@/hooks/useHistoricalMonthlyExpense'
import { RealtimeProvider } from '@/components/dashboard/RealtimeProvider'
import { computeFinancialHealthScore, compute503020, resolveCustomBaseline } from '@/lib/financialEngine'
import { usePersonalDebtTotal } from '@/hooks/usePersonalDebtTotal'
import { clearLocalUserData, LOCAL_DAILY_SETTINGS_PREFIX } from '@/lib/userSettings'
import { resolveExpenseBucket, type CategoryBucket } from '@/lib/categoryBuckets'
import { formatRupiahCompact } from '@/lib/formatters'
import { Brain, ChevronRight, FolderTree, Loader2, LogOut, Trash2 } from 'lucide-react'
import { getSupabaseClient } from '@/lib/supabase/client'

const INPUT_CLASS =
  'h-11 w-full rounded-lg border border-input bg-card px-3 text-base text-foreground placeholder:text-muted-foreground md:text-sm'

const SETTINGS_LINKS = [
  {
    href: '/settings/categories',
    icon: FolderTree,
    title: 'Kategori & subkategori',
    description: 'Tambah, ubah nama, emoji, dan kategori kustom',
  },
  {
    href: '/settings/ai-rules',
    icon: Brain,
    title: 'Aturan AI Advisor',
    description: 'Atur preferensi dan kebiasaan AI dalam mencatat keuangan',
  },
]

export default function ProfilePage() {
  const { user, logout } = useAuth()
  const { accounts, loading: accountsLoading, error: accountsError, refetch: refetchAccounts } = useAccounts()
  const { assets, loading: assetsLoading, error: assetsError, refetch: refetchAssets } = useAssets()
  const date = useMemo(() => new Date(), [])
  const {
    transactions,
    loading: transactionsLoading,
    error: transactionsError,
    refetch: refetchTransactions,
  } = useTransactions({ date, limit: 5000 })
  const { budgets, loading: budgetsLoading, error: budgetsError, refetch: refetchBudgets } = useBudgets(date)
  const { categories } = useCategories()
  const { settings: userSettings } = useUserSettings()
  const {
    avgMonthlyExpense: historicalAvgExpense,
    hasHistory: hasExpenseHistory,
    loading: historyLoading,
  } = useHistoricalMonthlyExpense(3)
  const metrics = useDashboardMetrics(accounts, budgets as any, transactions, date, assets)

  // Score and stats are only shown once every source has settled; partial data
  // would render as "BELUM ADA DATA" / Rp 0.
  const statsLoading =
    accountsLoading || assetsLoading || transactionsLoading || budgetsLoading || historyLoading
  const statsError = accountsError || assetsError || transactionsError || budgetsError

  // Password state
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [pwdLoading, setPwdLoading] = useState(false)
  const [pwdSuccess, setPwdSuccess] = useState('')
  const [pwdError, setPwdError] = useState('')

  // Delete account state
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [deleteConfirmationInput, setDeleteConfirmationInput] = useState('')
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const supabase = getSupabaseClient()

  const displayName = user?.username || process.env.NEXT_PUBLIC_USER_NAME || 'Pengguna'
  const initials = displayName.slice(0, 2).toUpperCase()
  const email = user?.email || `${displayName.toLowerCase()}@rayfin.local`

  // 1. Calculate 50/30/20 Breakdown identical to Dashboard
  const expenseOnly = useMemo(() => transactions.filter(t => t.flow_type === 'EXPENSE'), [transactions])
  const bucketMap = useMemo<Map<string, CategoryBucket>>(
    () => new Map(categories.map((c) => [c.name, c.budget_bucket as CategoryBucket])),
    [categories]
  )
  const needsTotal  = useMemo(() => expenseOnly.filter(t => resolveExpenseBucket(t.category, bucketMap) === 'needs').reduce((s, t) => s + t.amount, 0), [expenseOnly, bucketMap])
  const wantsTotal  = useMemo(() => expenseOnly.filter(t => resolveExpenseBucket(t.category, bucketMap) === 'wants').reduce((s, t) => s + t.amount, 0), [expenseOnly, bucketMap])
  const savingsSpentTotal = useMemo(() => expenseOnly.filter(t => resolveExpenseBucket(t.category, bucketMap) === 'savings').reduce((s, t) => s + t.amount, 0), [expenseOnly, bucketMap])
  const daysInMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  const customBaseline = resolveCustomBaseline(userSettings.custom_baseline)

  const budget503020 = useMemo(() => {
    return compute503020(
      needsTotal,
      wantsTotal,
      metrics.totalBudgetThisMonth,
      metrics.totalIncomeThisMonth,
      date.getDate(),
      daysInMonth,
      customBaseline,
      savingsSpentTotal
    )
  }, [needsTotal, wantsTotal, savingsSpentTotal, metrics.totalBudgetThisMonth, metrics.totalIncomeThisMonth, date, daysInMonth, customBaseline])

  const personalDebts = usePersonalDebtTotal()

  // Same asset set as net worth everywhere else (computeNetWorth).
  const totalAssetValue = metrics.assetValue ?? 0

  // 2. 4-Pillar Composite Score identical to Dashboard
  const healthResult = useMemo(() => {
    return computeFinancialHealthScore(
      needsTotal,
      wantsTotal,
      metrics.totalExpenseThisMonth,
      budget503020.effectiveBaseline,
      metrics.liquidAssets,
      metrics.ccDebt,
      personalDebts,
      totalAssetValue,
      transactions.length === 0 && metrics.totalIncomeThisMonth === 0 && metrics.totalBudgetThisMonth === 0,
      hasExpenseHistory ? historicalAvgExpense : null
    )
  }, [
    needsTotal,
    wantsTotal,
    metrics.totalExpenseThisMonth,
    budget503020.effectiveBaseline,
    metrics.liquidAssets,
    metrics.ccDebt,
    personalDebts,
    totalAssetValue,
    transactions.length,
    metrics.totalIncomeThisMonth,
    metrics.totalBudgetThisMonth,
    hasExpenseHistory,
    historicalAvgExpense,
  ])

  // Runway only from complete past months — never the partial current month.
  const runway = hasExpenseHistory ? metrics.liquidAssets / historicalAvgExpense : null

  const stats = [
    { label: 'Transaksi bulan ini', value: String(transactions.length) },
    {
      label: 'Sisa tabungan',
      value: formatRupiahCompact(Math.max(metrics.totalIncomeThisMonth - metrics.totalExpenseThisMonth, 0)),
    },
    { label: 'Kekayaan bersih', value: formatRupiahCompact(metrics.netWorth) },
    { label: 'Runway likuid', value: runway === null ? 'Butuh data' : `${runway.toFixed(1)} bulan` },
  ]

  const deleteConfirmed =
    deleteConfirmationInput.trim().toLowerCase() === displayName.trim().toLowerCase()

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setPwdError('')
    setPwdSuccess('')

    if (!newPassword || newPassword.length < 6) {
      setPwdError('Password baru minimal 6 karakter')
      return
    }

    if (newPassword !== confirmNewPassword) {
      setPwdError('Konfirmasi password baru tidak cocok')
      return
    }

    setPwdLoading(true)
    try {
      // Supabase update user password
      const { error } = await supabase.auth.updateUser({
        password: newPassword
      })

      if (error) throw error

      setPwdSuccess('Password berhasil diperbarui! Gunakan password baru saat login berikutnya.')
      setNewPassword('')
      setConfirmNewPassword('')
    } catch (err: any) {
      setPwdError(err.message || 'Gagal mengubah password')
    } finally {
      setPwdLoading(false)
    }
  }

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!deleteConfirmed) {
      setDeleteError(`Ketik "${displayName}" secara persis untuk konfirmasi`)
      return
    }

    setDeleteLoading(true)
    setDeleteError('')
    try {
      const res = await fetch('/api/user/delete-account', {
        method: 'DELETE',
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menghapus akun')
      }

      // Clear all local storage caches
      clearLocalUserData()
      try {
        localStorage.removeItem('rayfin_ai_chat_v1')
        if (user) localStorage.removeItem(`${LOCAL_DAILY_SETTINGS_PREFIX}${user.id}`)
      } catch {}

      await logout()
      window.location.href = '/register'
    } catch (err: any) {
      setDeleteError(err.message || 'Gagal menghapus akun')
      setDeleteLoading(false)
    }
  }

  return (
    <RealtimeProvider>
      <div className="flex flex-col gap-6">
        <PageHeader title="Profil & akun" description="Kelola akun, keamanan, dan preferensi" />

        {/* Identity */}
        <div className="flex items-center gap-4">
          <span
            aria-hidden="true"
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary/10 text-lg font-semibold text-primary"
          >
            {initials}
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-foreground">{displayName}</h2>
            <p className="truncate text-sm text-muted-foreground">{email}</p>
          </div>
        </div>

        {statsError && (
          <ErrorBanner
            message={statsError}
            onRetry={() => {
              refetchAccounts()
              refetchAssets()
              refetchTransactions()
              refetchBudgets()
            }}
          />
        )}

        {statsLoading ? (
          <ProfileStatsSkeleton />
        ) : (
          <>
            {/* Same card and same score as the dashboard */}
            <HealthScore result={healthResult} />

            <dl className="grid grid-cols-2 gap-5 rounded-xl border border-border bg-card p-4 md:grid-cols-4 md:p-5">
              {stats.map((stat) => (
                <div key={stat.label} className="min-w-0">
                  <dt className="text-xs text-muted-foreground">{stat.label}</dt>
                  <dd className="mt-1 truncate text-base font-semibold tabular-nums text-foreground">{stat.value}</dd>
                </div>
              ))}
            </dl>
          </>
        )}

        {/* Settings */}
        <section aria-labelledby="settings-title" className="overflow-hidden rounded-xl border border-border bg-card">
          <h2 id="settings-title" className="px-4 py-4 text-base font-semibold text-foreground md:px-5">
            Pengaturan
          </h2>
          <div className="divide-y divide-border border-t border-border">
            {SETTINGS_LINKS.map(({ href, icon: Icon, title, description }) => (
              <Link
                key={href}
                href={href}
                className="flex items-center gap-3 px-4 py-4 transition-colors hover:bg-surface-2 focus-visible:-outline-offset-2 md:px-5"
              >
                <Icon className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-foreground">{title}</span>
                  <span className="block text-xs text-muted-foreground">{description}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </Link>
            ))}
            <div className="flex items-center justify-between gap-3 px-4 py-4 md:px-5">
              <div>
                <p className="text-sm font-medium text-foreground">Tema tampilan</p>
                <p className="text-xs text-muted-foreground">Mode terang atau gelap</p>
              </div>
              <ThemeToggle size="lg" showLabel />
            </div>
            <div className="flex items-center justify-between gap-3 px-4 py-4 md:px-5">
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">Sesi</p>
                <p className="truncate text-xs text-muted-foreground">Login sebagai {displayName}</p>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => logout()}
                className="h-11 shrink-0 rounded-lg shadow-none"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Keluar
              </Button>
            </div>
          </div>
        </section>

        {/* Change password */}
        <section
          aria-labelledby="password-title"
          className="rounded-xl border border-border bg-card p-4 md:p-5"
        >
          <h2 id="password-title" className="text-base font-semibold text-foreground">
            Ubah password
          </h2>
          <form onSubmit={handleUpdatePassword} className="mt-4 space-y-4">
            <div>
              <label htmlFor="new-password" className="mb-1.5 block text-sm font-medium text-foreground">
                Password baru
              </label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className={INPUT_CLASS}
                required
              />
            </div>
            <div>
              <label htmlFor="confirm-password" className="mb-1.5 block text-sm font-medium text-foreground">
                Konfirmasi password baru
              </label>
              <input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                placeholder="Ulangi password baru"
                className={INPUT_CLASS}
                required
              />
            </div>

            {pwdError && <p role="alert" className="text-sm text-expense">{pwdError}</p>}
            {pwdSuccess && <p role="status" className="text-sm text-income">{pwdSuccess}</p>}

            <Button type="submit" disabled={pwdLoading} className="h-11 rounded-lg shadow-none">
              {pwdLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {pwdLoading ? 'Menyimpan...' : 'Simpan password baru'}
            </Button>
          </form>
        </section>

        {/* Delete account */}
        <section
          aria-labelledby="danger-title"
          className="rounded-xl border border-expense/40 bg-card p-4 md:p-5"
        >
          <h2 id="danger-title" className="text-base font-semibold text-foreground">
            Hapus akun
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Seluruh data transaksi, anggaran, aset, utang, dan riwayat AI kamu akan dihapus permanen dari server.
            Tindakan ini tidak dapat dibatalkan.
          </p>
          <Button
            type="button"
            variant="destructive"
            onClick={() => {
              setDeleteConfirmationInput('')
              setDeleteError('')
              setShowDeleteModal(true)
            }}
            className="mt-4 h-11 rounded-lg shadow-none"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Hapus akun permanen
          </Button>
        </section>
      </div>

      <Dialog open={showDeleteModal} onOpenChange={(next) => !deleteLoading && setShowDeleteModal(next)}>
        <DialogContent className="w-[calc(100%-2rem)]">
          <DialogHeader className="pr-10">
            <DialogTitle>Hapus akun permanen?</DialogTitle>
            <DialogDescription>
              Ketik <span className="font-semibold text-foreground">{displayName}</span> untuk mengonfirmasi.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleDeleteAccount} className="space-y-4">
            <input
              type="text"
              aria-label="Ketik username untuk konfirmasi"
              autoComplete="off"
              value={deleteConfirmationInput}
              onChange={(e) => {
                setDeleteConfirmationInput(e.target.value)
                if (deleteError) setDeleteError('')
              }}
              placeholder={displayName}
              className={INPUT_CLASS}
              autoFocus
              required
            />
            {deleteError && <p role="alert" className="text-sm text-expense">{deleteError}</p>}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                disabled={deleteLoading}
                onClick={() => setShowDeleteModal(false)}
                className="h-11"
              >
                Batal
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={deleteLoading || !deleteConfirmed}
                className="h-11 shadow-none"
              >
                {deleteLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {deleteLoading ? 'Menghapus...' : 'Ya, hapus akun'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </RealtimeProvider>
  )
}
