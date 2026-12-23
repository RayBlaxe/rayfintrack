'use client'

import { Pencil, Scale, Trash2 } from 'lucide-react'
import type { Account } from '@/types'
import { BankLogo } from '@/components/shared/BankLogo'
import { ExpandableRow } from '@/components/wallets/ExpandableRow'
import { walletName, walletType } from '@/components/wallets/walletDisplay'
import { getAccountTypeLabel, getBankTheme, isDebtAccountType } from '@/lib/bankThemes'
import { formatRupiah, formatRupiahCompact } from '@/lib/formatters'
import { cn } from '@/lib/utils'

export interface WalletActions {
  onReconcile: (account: Account) => void
  onEdit: (account: Account) => void
  onDelete: (account: Account) => void
}

interface Props extends WalletActions {
  title: string
  /** Groups without wallets are skipped. Group titles show when there is more than one. */
  groups: { title: string; accounts: Account[] }[]
}

function sumBalance(accounts: Account[]): number {
  return accounts.reduce((sum, a) => sum + (Number(a.current_balance) || 0), 0)
}

function WalletRow({ account, onReconcile, onEdit, onDelete }: { account: Account } & WalletActions) {
  const balance = Number(account.current_balance) || 0
  const type = walletType(account.account_name)
  const owes = isDebtAccountType(type) && balance < 0

  return (
    <ExpandableRow
      mark={<BankLogo name={account.account_name} variant={isDebtAccountType(type) ? 'card' : 'brand'} />}
      accentColor={getBankTheme(account.account_name).primaryColor}
      title={walletName(account.account_name)}
      meta={owes ? `${getAccountTypeLabel(type)} · Terutang` : getAccountTypeLabel(type)}
      amount={formatRupiah(balance)}
      amountClassName={balance < 0 ? 'text-expense' : 'text-foreground'}
      actions={[
        { label: 'Kalibrasi saldo', icon: Scale, onClick: () => onReconcile(account) },
        { label: 'Edit', icon: Pencil, onClick: () => onEdit(account) },
        { label: 'Hapus', icon: Trash2, onClick: () => onDelete(account), destructive: true },
      ]}
    />
  )
}

/** A card of wallet rows, split by instrument type when there are several. */
export function WalletSection({ title, groups, ...actions }: Props) {
  const filled = groups.filter((group) => group.accounts.length > 0)
  if (filled.length === 0) return null

  const all = filled.flatMap((group) => group.accounts)
  const total = sumBalance(all)

  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-4 md:px-5">
        <h2 className="min-w-0 text-base font-semibold text-foreground">{title}</h2>
        <p className="flex shrink-0 items-center gap-2 text-sm tabular-nums">
          <span className="text-muted-foreground">{all.length} akun</span>
          <span className={cn('font-semibold', total < 0 ? 'text-expense' : 'text-foreground')}>
            {formatRupiahCompact(total)}
          </span>
        </p>
      </div>
      {filled.map((group) => (
        <div key={group.title} className="border-b border-border last:border-b-0">
          {filled.length > 1 && (
            <div className="flex items-center justify-between gap-3 border-b border-border bg-surface-2 px-4 py-2 text-xs md:px-5">
              <h3 className="font-semibold text-foreground">{group.title}</h3>
              <span className="font-medium tabular-nums text-muted-foreground">
                {formatRupiahCompact(sumBalance(group.accounts))}
              </span>
            </div>
          )}
          <ul className="divide-y divide-border">
            {group.accounts.map((account) => (
              <WalletRow key={account.id} account={account} {...actions} />
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}
