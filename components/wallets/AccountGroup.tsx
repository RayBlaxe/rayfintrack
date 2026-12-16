'use client'

import React from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Account } from '@/types'
import { BankLogo } from '@/components/shared/BankLogo'
import {
  ACCOUNT_BALANCE_TEXT_CLASS,
  ACCOUNT_CARD_CC_SURFACE,
  ACCOUNT_CARD_INTERACTIVE_SURFACE,
  ACCOUNT_CARD_STANDARD_SURFACE,
  ACCOUNT_DEBT_BADGE_CLASS,
  getAccountTypeLabel,
  getBankTheme,
  isDebtAccountType,
  getBrandEdgeBackground,
  getBrandWashBackground,
  type BankTheme,
} from '@/lib/bankThemes'
import { formatRupiah, formatRupiahCompact } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { Plus, SlidersHorizontal } from 'lucide-react'

interface Props {
  title: string
  accounts: Account[]
  /** Only accounts whose resolved wallet type is in this list are rendered. */
  types: BankTheme['type'][]
  onSelectAccount?: (account: Account) => void
  onAddAccount?: () => void
}

function AccountCard({
  account,
  index,
  onSelect,
}: {
  account: Account
  index: number
  onSelect?: (account: Account) => void
}) {
  const prefersReducedMotion = useReducedMotion()
  const theme = getBankTheme(account.account_name)
  const isCC = isDebtAccountType(theme.type)
  const isNegative = account.current_balance < 0
  const displayName = theme.label || account.account_name
  const typeLabel = getAccountTypeLabel(theme.type)

  const sharedClassName = cn(
    'group w-full text-left p-3.5 sm:p-4',
    ACCOUNT_CARD_INTERACTIVE_SURFACE,
    isCC ? ACCOUNT_CARD_CC_SURFACE : ACCOUNT_CARD_STANDARD_SURFACE,
    onSelect
      ? 'cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-500 focus-visible:outline-offset-2'
      : 'cursor-default'
  )

  const motionProps = {
    initial: prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 },
    animate: prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 },
    transition: {
      duration: 0.28,
      delay: prefersReducedMotion ? 0 : Math.min(index * 0.035, 0.24),
      ease: [0.22, 1, 0.36, 1] as const,
    },
  }

  const cardInner = (
    <>
      {/* 1.5px brand accent edge */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px]"
        style={{ background: getBrandEdgeBackground(theme.primaryColor) }}
      />

      {/* Low-opacity brand wash */}
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-0',
          isCC ? 'opacity-100' : 'opacity-[0.055] dark:opacity-[0.11]'
        )}
        style={{ background: getBrandWashBackground(theme.primaryColor, isCC) }}
      />

      <div className="relative z-10 flex items-center justify-between gap-3">
        {/* Left: 44px Logo Tile + Account Identity */}
        <div className="flex items-center gap-3.5 min-w-0 flex-1">
          <BankLogo name={account.account_name} size="md" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={cn(
                  'truncate text-sm font-semibold tracking-tight',
                  isCC ? 'text-slate-100' : 'text-slate-900 dark:text-slate-100'
                )}
              >
                {displayName}
              </span>
              <span
                className={cn(
                  'shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-medium tracking-wide',
                  isCC
                    ? 'bg-white/[0.08] text-slate-300 ring-1 ring-inset ring-white/10'
                    : 'bg-slate-100/90 text-slate-600 ring-1 ring-inset ring-slate-900/[0.05] dark:bg-slate-800/90 dark:text-slate-300 dark:ring-white/[0.06]'
                )}
              >
                {typeLabel}
              </span>
            </div>
            <p
              className={cn(
                'mt-0.5 truncate font-mono text-[11px]',
                isCC ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'
              )}
            >
              ID: {account.account_name}
            </p>
            {/* Mobile: balance stacked under the identity so the name isn't squeezed */}
            <p
              className={cn(
                ACCOUNT_BALANCE_TEXT_CLASS,
                'sm:hidden mt-1 text-base leading-tight',
                isCC
                  ? isNegative
                    ? 'text-rose-300'
                    : 'text-slate-50'
                  : isNegative
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-950 dark:text-slate-50'
              )}
            >
              {formatRupiah(account.current_balance)}
            </p>
            {isCC && isNegative && (
              <div className="mt-1 sm:hidden">
                <span className={ACCOUNT_DEBT_BADGE_CLASS}>
                  <span className="h-1.5 w-1.5 rounded-full bg-rose-400" aria-hidden="true" />
                  Tagihan Terutang
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Right: Hero Balance + Action Affordance */}
        <div className="flex items-center gap-2.5 shrink-0 text-right">
          <div className="hidden sm:block">
            <p
              className={cn(
                ACCOUNT_BALANCE_TEXT_CLASS,
                'text-sm sm:text-base leading-tight whitespace-nowrap',
                isCC
                  ? isNegative
                    ? 'text-rose-300'
                    : 'text-slate-50'
                  : isNegative
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-950 dark:text-slate-50'
              )}
            >
              {formatRupiah(account.current_balance)}
            </p>
            {isCC && isNegative && (
              <div className="mt-1.5 flex justify-end">
                <span className={ACCOUNT_DEBT_BADGE_CLASS}>
                  <span className="h-1.5 w-1.5 rounded-full bg-rose-400" aria-hidden="true" />
                  Tagihan Terutang
                </span>
              </div>
            )}
          </div>

          {onSelect && (
            <span
              aria-hidden="true"
              className={cn(
                'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-all duration-150 ease-out',
                'opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:translate-x-1',
                '[@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-hover:translate-x-0',
                '[@media(hover:hover)]:group-focus-visible:opacity-100 [@media(hover:hover)]:group-focus-visible:translate-x-0',
                isCC
                  ? 'bg-white/[0.08] text-slate-300 group-hover:bg-white/[0.14] group-hover:text-white'
                  : 'bg-slate-100 text-slate-500 group-hover:bg-emerald-50 group-hover:text-emerald-600 dark:bg-slate-800/90 dark:text-slate-400 dark:group-hover:bg-emerald-950/60 dark:group-hover:text-emerald-400'
              )}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </span>
          )}
        </div>
      </div>
      {onSelect && <span className="sr-only"> — Kelola rekening</span>}
    </>
  )

  if (onSelect) {
    return (
      <motion.button
        type="button"
        onClick={() => onSelect(account)}
        className={sharedClassName}
        {...motionProps}
      >
        {cardInner}
      </motion.button>
    )
  }

  return (
    <motion.div className={sharedClassName} {...motionProps}>
      {cardInner}
    </motion.div>
  )
}

export function AccountGroup({
  title,
  accounts,
  types,
  onSelectAccount,
  onAddAccount,
}: Props) {
  const filtered = accounts.filter((a) => types.includes(getBankTheme(a.account_name).type))

  if (filtered.length === 0) return null

  const totalBalance = filtered.reduce((sum, a) => sum + Number(a.current_balance || 0), 0)

  return (
    <section className="bg-white dark:bg-[#111827] rounded-3xl border border-slate-200/90 dark:border-slate-800/90 shadow-[0_1px_3px_rgba(15,23,42,0.04)] dark:shadow-none overflow-hidden transition-colors">
      <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/40 flex items-center justify-between gap-3">
        <h3 className="text-slate-900 dark:text-slate-50 font-bold text-sm tracking-tight">{title}</h3>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] font-semibold font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {filtered.length} Akun
          </span>
          <span
            className={cn(
              'text-[11px] font-bold font-mono tabular-nums',
              totalBalance < 0
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-slate-700 dark:text-slate-200'
            )}
          >
            {formatRupiahCompact(totalBalance)}
          </span>
          {onAddAccount && (
            <button
              type="button"
              onClick={onAddAccount}
              className="inline-flex items-center gap-1 rounded-full bg-slate-200/70 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition-colors focus-visible:outline-2 focus-visible:outline-emerald-500 focus-visible:outline-offset-2"
            >
              <Plus className="h-3 w-3" aria-hidden="true" />
              <span>Tambah</span>
            </button>
          )}
        </div>
      </div>
      <div className="p-3.5 sm:p-4 space-y-2.5">
        {filtered.map((a, i) => (
          <AccountCard key={a.id} account={a} index={i} onSelect={onSelectAccount} />
        ))}
      </div>
    </section>
  )
}
