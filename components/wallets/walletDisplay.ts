import { ACCOUNT_LABELS } from '@/lib/constants'
import {
  BANK_PRESETS,
  getBankTheme,
  isDebtAccountName,
  isDebtAccountType,
  type BankTheme,
} from '@/lib/bankThemes'

/** "CIMB_NIAGA" → "CIMB Niaga". Custom wallets keep the name the user typed. */
export function walletName(accountName: string): string {
  return ACCOUNT_LABELS[accountName] ?? BANK_PRESETS[accountName]?.shortLabel ?? accountName
}

/**
 * Instrument type from getBankTheme, except that a debt name wins over its bank
 * brand: "KARTU KREDIT BCA" is a card, as net worth already treats it.
 */
export function walletType(accountName: string): BankTheme['type'] {
  const { type } = getBankTheme(accountName)
  if (isDebtAccountType(type) || !isDebtAccountName(accountName)) return type
  return accountName.toUpperCase().includes('PAYLATER') ? 'PAYLATER' : 'CREDIT_CARD'
}
