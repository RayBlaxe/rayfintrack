import { Card, CardContent } from '@/components/ui/card'
import { Account } from '@/types'
import { formatRupiah } from '@/lib/formatters'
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
} from '@/lib/bankThemes'
import { cn } from '@/lib/utils'

interface Props {
  account: Account
}

export function WalletCard({ account }: Props) {
  const theme = getBankTheme(account.account_name)
  const isCC = isDebtAccountType(theme.type)
  const isNegative = account.current_balance < 0
  const displayName = theme.shortLabel || theme.label || account.account_name
  const typeLabel = getAccountTypeLabel(theme.type)

  return (
    <Card
      className={cn(
        'min-w-[174px] sm:min-w-[180px] md:min-w-0 flex-shrink-0 flex flex-col justify-between',
        ACCOUNT_CARD_INTERACTIVE_SURFACE,
        isCC ? ACCOUNT_CARD_CC_SURFACE : ACCOUNT_CARD_STANDARD_SURFACE
      )}
    >
      {/* 1.5px brand accent edge */}
      <div
        aria-hidden="true"
        className="h-[1.5px] w-full shrink-0"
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

      <CardContent className="relative z-10 flex flex-1 flex-col justify-between p-3.5 sm:p-4">
        <div className="flex items-start justify-between gap-2 mb-3">
          <BankLogo name={account.account_name} size="sm" />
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

        <div className="min-w-0">
          <p
            className={cn(
              'truncate text-xs font-semibold tracking-tight',
              isCC ? 'text-slate-300' : 'text-slate-600 dark:text-slate-300'
            )}
          >
            {displayName}
          </p>

          <p
            className={cn(
              ACCOUNT_BALANCE_TEXT_CLASS,
              'mt-1 truncate text-[16px] sm:text-[17px] leading-tight',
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
            <div className="mt-2">
              <span className={ACCOUNT_DEBT_BADGE_CLASS}>
                <span className="h-1.5 w-1.5 rounded-full bg-rose-400" aria-hidden="true" />
                Terutang
              </span>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
