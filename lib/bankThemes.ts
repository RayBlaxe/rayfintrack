/**
 * lib/bankThemes.ts
 * Visual theme styling & brand helpers for Indonesian Banks, E-Wallets, Cash, and Credit Cards
 */

import type { Account, BillType, RecurringBill } from '@/types'
import { ACCOUNT_LABELS } from '@/lib/constants'

export interface BankTheme {
  name: string
  label: string
  shortLabel?: string
  type: 'BANK' | 'E_WALLET' | 'CASH' | 'CREDIT_CARD' | 'PAYLATER' | 'INVESTMENT' | 'VOUCHER' | 'OTHER'
  primaryColor: string
  // Subtle atmospheric card background styling (used by modals & shared surfaces)
  bgClass: string
  borderClass: string
  badgeBg: string
  badgeText: string
  accentGlow: string
}

export const BANK_PRESETS: Record<string, BankTheme> = {
  BCA: {
    name: 'BCA',
    label: 'Bank Central Asia (BCA)',
    shortLabel: 'BCA',
    type: 'BANK',
    primaryColor: '#005BAA',
    bgClass: 'bg-white dark:bg-[#111827]',
    borderClass: 'border-slate-200/90 dark:border-slate-800 hover:border-blue-300/80 dark:hover:border-blue-800/70',
    badgeBg: 'bg-blue-500/10 dark:bg-blue-400/10',
    badgeText: 'text-blue-700 dark:text-blue-300',
    accentGlow: 'rgba(0, 91, 170, 0.12)',
  },
  SEABANK: {
    name: 'SEABANK',
    label: 'SeaBank Indonesia',
    shortLabel: 'SeaBank',
    type: 'BANK',
    primaryColor: '#FF5B00',
    bgClass: 'bg-white dark:bg-[#111827]',
    borderClass: 'border-slate-200/90 dark:border-slate-800 hover:border-orange-300/80 dark:hover:border-orange-800/70',
    badgeBg: 'bg-orange-500/10 dark:bg-orange-400/10',
    badgeText: 'text-orange-700 dark:text-orange-300',
    accentGlow: 'rgba(255, 91, 0, 0.12)',
  },
  MANDIRI: {
    name: 'MANDIRI',
    label: 'Bank Mandiri',
    shortLabel: 'Mandiri',
    type: 'BANK',
    primaryColor: '#003D79',
    bgClass: 'bg-white dark:bg-[#111827]',
    borderClass: 'border-slate-200/90 dark:border-slate-800 hover:border-sky-300/80 dark:hover:border-sky-800/70',
    badgeBg: 'bg-sky-500/10 dark:bg-sky-400/10',
    badgeText: 'text-sky-800 dark:text-sky-300',
    accentGlow: 'rgba(0, 61, 121, 0.12)',
  },
  BNI: {
    name: 'BNI',
    label: 'Bank Negara Indonesia (BNI)',
    shortLabel: 'BNI',
    type: 'BANK',
    primaryColor: '#006885',
    bgClass: 'bg-white dark:bg-[#111827]',
    borderClass: 'border-slate-200/90 dark:border-slate-800 hover:border-teal-300/80 dark:hover:border-teal-800/70',
    badgeBg: 'bg-teal-500/10 dark:bg-teal-400/10',
    badgeText: 'text-teal-800 dark:text-teal-300',
    accentGlow: 'rgba(0, 104, 133, 0.12)',
  },
  BRI: {
    name: 'BRI',
    label: 'Bank Rakyat Indonesia (BRI)',
    shortLabel: 'BRI',
    type: 'BANK',
    primaryColor: '#00529C',
    bgClass: 'bg-white dark:bg-[#111827]',
    borderClass: 'border-slate-200/90 dark:border-slate-800 hover:border-blue-300/80 dark:hover:border-blue-800/70',
    badgeBg: 'bg-blue-500/10 dark:bg-blue-400/10',
    badgeText: 'text-blue-800 dark:text-blue-300',
    accentGlow: 'rgba(0, 82, 156, 0.12)',
  },
  JAGO: {
    name: 'JAGO',
    label: 'Bank Jago',
    shortLabel: 'Bank Jago',
    type: 'BANK',
    primaryColor: '#F59E0B',
    bgClass: 'bg-white dark:bg-[#111827]',
    borderClass: 'border-slate-200/90 dark:border-slate-800 hover:border-amber-300/80 dark:hover:border-amber-800/70',
    badgeBg: 'bg-amber-500/10 dark:bg-amber-400/10',
    badgeText: 'text-amber-800 dark:text-amber-300',
    accentGlow: 'rgba(245, 158, 11, 0.12)',
  },
  CIMB_NIAGA: {
    name: 'CIMB_NIAGA',
    label: 'CIMB Niaga',
    shortLabel: 'CIMB Niaga',
    type: 'BANK',
    primaryColor: '#C8102E',
    bgClass: 'bg-white dark:bg-[#111827]',
    borderClass: 'border-slate-200/90 dark:border-slate-800 hover:border-red-300/80 dark:hover:border-red-800/70',
    badgeBg: 'bg-red-500/10 dark:bg-red-400/10',
    badgeText: 'text-red-700 dark:text-red-300',
    accentGlow: 'rgba(200, 16, 46, 0.12)',
  },
  CIMB_OCTO_PAY: {
    name: 'CIMB_OCTO_PAY',
    label: 'CIMB OCTO Pay',
    shortLabel: 'CIMB OCTO',
    type: 'E_WALLET',
    primaryColor: '#C8102E',
    bgClass: 'bg-white dark:bg-[#111827]',
    borderClass: 'border-slate-200/90 dark:border-slate-800 hover:border-red-300/80 dark:hover:border-red-800/70',
    badgeBg: 'bg-red-500/10 dark:bg-red-400/10',
    badgeText: 'text-red-700 dark:text-red-300',
    accentGlow: 'rgba(200, 16, 46, 0.12)',
  },
  BSI: {
    name: 'BSI',
    label: 'Bank Syariah Indonesia (BSI)',
    shortLabel: 'BSI',
    type: 'BANK',
    primaryColor: '#00A39D',
    bgClass: 'bg-white dark:bg-[#111827]',
    borderClass: 'border-slate-200/90 dark:border-slate-800 hover:border-teal-300/80 dark:hover:border-teal-800/70',
    badgeBg: 'bg-teal-500/10 dark:bg-teal-400/10',
    badgeText: 'text-teal-700 dark:text-teal-300',
    accentGlow: 'rgba(0, 163, 157, 0.12)',
  },
  GOPAY: {
    name: 'GOPAY',
    label: 'GoPay',
    shortLabel: 'GoPay',
    type: 'E_WALLET',
    primaryColor: '#00AED6',
    bgClass: 'bg-white dark:bg-[#111827]',
    borderClass: 'border-slate-200/90 dark:border-slate-800 hover:border-cyan-300/80 dark:hover:border-cyan-800/70',
    badgeBg: 'bg-cyan-500/10 dark:bg-cyan-400/10',
    badgeText: 'text-cyan-700 dark:text-cyan-300',
    accentGlow: 'rgba(0, 174, 214, 0.12)',
  },
  SHOPEEPAY: {
    name: 'SHOPEEPAY',
    label: 'ShopeePay',
    shortLabel: 'ShopeePay',
    type: 'E_WALLET',
    primaryColor: '#EE4D2D',
    bgClass: 'bg-white dark:bg-[#111827]',
    borderClass: 'border-slate-200/90 dark:border-slate-800 hover:border-orange-300/80 dark:hover:border-orange-800/70',
    badgeBg: 'bg-orange-500/10 dark:bg-orange-400/10',
    badgeText: 'text-orange-700 dark:text-orange-300',
    accentGlow: 'rgba(238, 77, 45, 0.12)',
  },
  SPAYLATER: {
    name: 'SPAYLATER',
    label: 'SPayLater (Shopee)',
    shortLabel: 'SPayLater',
    type: 'PAYLATER',
    primaryColor: '#F53D2D',
    bgClass: 'bg-white dark:bg-[#111827]',
    borderClass: 'border-slate-200/90 dark:border-slate-800 hover:border-orange-300/80 dark:hover:border-orange-800/70',
    badgeBg: 'bg-orange-500/10 dark:bg-orange-400/10',
    badgeText: 'text-orange-700 dark:text-orange-300',
    accentGlow: 'rgba(245, 61, 45, 0.14)',
  },
  DANA: {
    name: 'DANA',
    label: 'DANA Wallet',
    shortLabel: 'DANA',
    type: 'E_WALLET',
    primaryColor: '#118EEA',
    bgClass: 'bg-white dark:bg-[#111827]',
    borderClass: 'border-slate-200/90 dark:border-slate-800 hover:border-sky-300/80 dark:hover:border-sky-800/70',
    badgeBg: 'bg-sky-500/10 dark:bg-sky-400/10',
    badgeText: 'text-sky-700 dark:text-sky-300',
    accentGlow: 'rgba(17, 142, 234, 0.12)',
  },
  OVO: {
    name: 'OVO',
    label: 'OVO',
    shortLabel: 'OVO',
    type: 'E_WALLET',
    primaryColor: '#4C2A86',
    bgClass: 'bg-white dark:bg-[#111827]',
    borderClass: 'border-slate-200/90 dark:border-slate-800 hover:border-purple-300/80 dark:hover:border-purple-800/70',
    badgeBg: 'bg-purple-500/10 dark:bg-purple-400/10',
    badgeText: 'text-purple-700 dark:text-purple-300',
    accentGlow: 'rgba(76, 42, 134, 0.12)',
  },
  CASH: {
    name: 'CASH',
    label: 'Uang Tunai (Cash)',
    shortLabel: 'Tunai',
    type: 'CASH',
    primaryColor: '#10B981',
    bgClass: 'bg-white dark:bg-[#111827]',
    borderClass: 'border-slate-200/90 dark:border-slate-800 hover:border-emerald-300/80 dark:hover:border-emerald-800/70',
    badgeBg: 'bg-emerald-500/10 dark:bg-emerald-400/10',
    badgeText: 'text-emerald-700 dark:text-emerald-300',
    accentGlow: 'rgba(16, 185, 129, 0.12)',
  },
  MEGA_SYARIAH: {
    name: 'MEGA_SYARIAH',
    label: 'Kartu Kredit (Mega)',
    shortLabel: 'Mega Syariah',
    type: 'CREDIT_CARD',
    primaryColor: '#8B5CF6',
    bgClass: 'bg-slate-50 dark:bg-[#111827]',
    borderClass: 'border-slate-200/90 dark:border-slate-700/70 hover:border-purple-300/80 dark:hover:border-purple-700/60',
    badgeBg: 'bg-purple-500/10 dark:bg-purple-400/15',
    badgeText: 'text-purple-700 dark:text-purple-300',
    accentGlow: 'rgba(139, 92, 246, 0.16)',
  },
  HONEST_CARD: {
    name: 'HONEST_CARD',
    label: 'Kartu Kredit (Honest)',
    shortLabel: 'Honest Card',
    type: 'CREDIT_CARD',
    primaryColor: '#E11D48',
    bgClass: 'bg-slate-50 dark:bg-[#111827]',
    borderClass: 'border-slate-200/90 dark:border-slate-700/70 hover:border-rose-300/80 dark:hover:border-rose-700/60',
    badgeBg: 'bg-rose-500/10 dark:bg-rose-400/15',
    badgeText: 'text-rose-700 dark:text-rose-300',
    accentGlow: 'rgba(225, 29, 72, 0.16)',
  },
  STOCKBIT: {
    name: 'STOCKBIT',
    label: 'RDN Investasi (Stockbit)',
    shortLabel: 'Stockbit RDN',
    type: 'INVESTMENT',
    primaryColor: '#10B981',
    bgClass: 'bg-white dark:bg-[#111827]',
    borderClass: 'border-slate-200/90 dark:border-slate-800 hover:border-emerald-300/80 dark:hover:border-emerald-800/70',
    badgeBg: 'bg-emerald-500/10 dark:bg-emerald-400/10',
    badgeText: 'text-emerald-700 dark:text-emerald-300',
    accentGlow: 'rgba(16, 185, 129, 0.12)',
  },
  VOUCHER_MAP: {
    name: 'VOUCHER_MAP',
    label: 'Voucher MAP',
    shortLabel: 'Voucher MAP',
    type: 'VOUCHER',
    primaryColor: '#E11D48',
    bgClass: 'bg-white dark:bg-[#111827]',
    borderClass: 'border-slate-200/90 dark:border-slate-800 hover:border-rose-300/80 dark:hover:border-rose-800/70',
    badgeBg: 'bg-rose-500/10 dark:bg-rose-400/10',
    badgeText: 'text-rose-700 dark:text-rose-300',
    accentGlow: 'rgba(225, 29, 72, 0.12)',
  },
}

export function getBankTheme(accountName: string): BankTheme {
  const norm = (accountName || '').toUpperCase().trim()

  // Match predefined presets
  for (const [key, preset] of Object.entries(BANK_PRESETS)) {
    if (norm === key || norm.includes(key)) {
      return preset
    }
  }

  // Match common Indonesian brand aliases
  if (norm.includes('SEA')) return BANK_PRESETS.SEABANK
  if (norm.includes('OCTO')) return BANK_PRESETS.CIMB_OCTO_PAY
  if (norm.includes('CIMB')) return BANK_PRESETS.CIMB_NIAGA
  if (norm.includes('VOUCHER')) return BANK_PRESETS.VOUCHER_MAP
  if (norm === 'OTHER') {
    return {
      name: 'OTHER',
      label: 'Lainnya',
      shortLabel: 'Lainnya',
      type: 'OTHER',
      primaryColor: '#94A3B8',
      bgClass: 'bg-white dark:bg-[#111827]',
      borderClass: 'border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700',
      badgeBg: 'bg-slate-500/10 dark:bg-slate-400/10',
      badgeText: 'text-slate-700 dark:text-slate-300',
      accentGlow: 'rgba(100, 116, 139, 0.12)',
    }
  }
  if (norm.includes('SYARIAH INDONESIA')) return BANK_PRESETS.BSI
  if (norm.includes('GO-PAY')) return BANK_PRESETS.GOPAY
  if (norm.includes('SHOPEE')) return BANK_PRESETS.SHOPEEPAY
  if (norm.includes('MEGA')) return BANK_PRESETS.MEGA_SYARIAH
  if (norm.includes('HONEST')) return BANK_PRESETS.HONEST_CARD

  // Investment accounts
  if (norm.includes('RDN') || norm.includes('INVESTASI') || norm.includes('BIBIT')) {
    return {
      name: accountName,
      label: accountName,
      shortLabel: accountName,
      type: 'INVESTMENT',
      primaryColor: '#10B981',
      bgClass: 'bg-white dark:bg-[#111827]',
      borderClass: 'border-slate-200/90 dark:border-slate-800 hover:border-emerald-300/80 dark:hover:border-emerald-800/70',
      badgeBg: 'bg-emerald-500/10 dark:bg-emerald-400/10',
      badgeText: 'text-emerald-700 dark:text-emerald-300',
      accentGlow: 'rgba(16, 185, 129, 0.12)',
    }
  }

  // Credit cards based on keywords
  if (
    norm.includes('CARD') ||
    norm.includes('KREDIT') ||
    norm.includes('CREDIT') ||
    norm.includes('KARTU') ||
    norm.includes('CICILAN') ||
    norm.includes('VISA') ||
    norm.includes('MASTER')
  ) {
    const isVisa = norm.includes('VISA')
    return {
      name: accountName,
      label: accountName,
      shortLabel: accountName,
      type: 'CREDIT_CARD',
      primaryColor: isVisa ? '#2563EB' : '#6366F1',
      bgClass: 'bg-slate-50 dark:bg-[#111827]',
      borderClass: 'border-slate-200/90 dark:border-slate-700/70 hover:border-indigo-300/80 dark:hover:border-indigo-700/60',
      badgeBg: 'bg-indigo-500/10 dark:bg-indigo-400/15',
      badgeText: 'text-indigo-700 dark:text-indigo-300',
      accentGlow: 'rgba(99, 102, 241, 0.16)',
    }
  }

  if (norm.includes('WALLET') || norm.includes('PAY') || norm.includes('OVO') || norm.includes('DANA') || norm.includes('GOPAY') || norm.includes('LINKAJA')) {
    return {
      name: accountName,
      label: accountName,
      shortLabel: accountName,
      type: 'E_WALLET',
      primaryColor: '#0EA5E9',
      bgClass: 'bg-white dark:bg-[#111827]',
      borderClass: 'border-slate-200/90 dark:border-slate-800 hover:border-sky-300/80 dark:hover:border-sky-800/70',
      badgeBg: 'bg-sky-500/10 dark:bg-sky-400/10',
      badgeText: 'text-sky-700 dark:text-sky-300',
      accentGlow: 'rgba(14, 165, 233, 0.12)',
    }
  }

  if (norm.includes('CASH') || norm.includes('TUNAI') || norm.includes('DOMPET')) {
    return BANK_PRESETS.CASH
  }

  // Default Bank
  return {
    name: accountName,
    label: accountName,
    shortLabel: accountName,
    type: 'BANK',
    primaryColor: '#64748B',
    bgClass: 'bg-white dark:bg-[#111827]',
    borderClass: 'border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700',
    badgeBg: 'bg-slate-500/10 dark:bg-slate-400/10',
    badgeText: 'text-slate-700 dark:text-slate-300',
    accentGlow: 'rgba(100, 116, 139, 0.12)',
  }
}

// ── Shared Visual Language Tokens (WalletCard & AccountCard) ────────────────

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim()
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : clean
  if (full.length !== 6) return `rgba(100, 116, 139, ${alpha})`
  const r = parseInt(full.slice(0, 2), 16)
  const g = parseInt(full.slice(2, 4), 16)
  const b = parseInt(full.slice(4, 6), 16)
  if ([r, g, b].some(Number.isNaN)) return `rgba(100, 116, 139, ${alpha})`
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

export function isDebtAccountType(type: BankTheme['type']): boolean {
  return type === 'CREDIT_CARD' || type === 'PAYLATER'
}

/**
 * Single source of truth for "is this account a debt/credit account?".
 * Explicit debt keywords win over bank-brand keywords (e.g. "Kartu Kredit BCA"
 * must NOT be classified as a plain BCA bank account), otherwise fall back to
 * the theme type resolved by getBankTheme().
 */
export function isDebtAccountName(accountName: string): boolean {
  const norm = (accountName || '').toUpperCase().trim()
  if (!norm) return false
  if (/(CARD|KREDIT|CREDIT|PAYLATER|CICILAN|VISA|MASTER)/.test(norm)) return true
  return isDebtAccountType(getBankTheme(accountName).type)
}

export function isCardBillType(billType: BillType): boolean {
  return billType === 'CREDIT_CARD' || billType === 'PAY_LATER'
}

// Words that describe the instrument, not the brand — never enough for a match.
const GENERIC_CARD_WORDS = new Set([
  'KARTU', 'KREDIT', 'CREDIT', 'CARD', 'CC', 'VISA', 'MASTER', 'MASTERCARD',
  'PAYLATER', 'PAY', 'LATER', 'CICILAN', 'TAGIHAN', 'BAYAR', 'BANK', 'SYARIAH',
])

function brandWords(...texts: (string | undefined)[]): Set<string> {
  const words = texts.filter(Boolean).join(' ').toUpperCase().split(/[^A-Z0-9]+/)
  return new Set(words.filter((w) => w.length > 1 && !GENERIC_CARD_WORDS.has(w)))
}

/**
 * Which of the user's card / pay-later wallets does this bill settle?
 * Bills have no explicit card column, so match the brand in the bill's name and
 * provider ("Shopee PayLater" → SPAYLATER), then fall back to the bill's own
 * account when that is a card. Returns null when nothing matches or the match
 * is ambiguous — callers must then treat the bill as untracked.
 */
export function resolveBillCardAccount(
  bill: Pick<RecurringBill, 'bill_type' | 'name' | 'provider' | 'source_account'>,
  accounts: Pick<Account, 'account_name'>[]
): string | null {
  if (!isCardBillType(bill.bill_type)) return null

  const cards = accounts
    .map((a) => a.account_name as string)
    .filter((name) => {
      if (!isDebtAccountName(name)) return false
      const isPayLater =
        name.toUpperCase().includes('PAYLATER') || getBankTheme(name).type === 'PAYLATER'
      return isPayLater === (bill.bill_type === 'PAY_LATER')
    })

  const billWords = brandWords(bill.name, bill.provider)
  const scored = cards.map((name) => {
    const words = brandWords(name, ACCOUNT_LABELS[name], getBankTheme(name).shortLabel)
    return { name, score: [...words].filter((w) => billWords.has(w)).length }
  })
  const best = Math.max(0, ...scored.map((c) => c.score))
  const matches = best > 0 ? scored.filter((c) => c.score === best).map((c) => c.name) : cards
  if (best > 0 && matches.length === 1) return matches[0]

  return matches.find((name) => name === bill.source_account) ?? null
}

export function getAccountTypeLabel(type: BankTheme['type']): string {
  switch (type) {
    case 'CREDIT_CARD':
      return 'Kartu Kredit'
    case 'PAYLATER':
      return 'PayLater'
    case 'E_WALLET':
      return 'E-Wallet'
    case 'CASH':
      return 'Kas Tunai'
    case 'INVESTMENT':
      return 'Investasi'
    case 'VOUCHER':
      return 'Voucher'
    case 'OTHER':
      return 'Lainnya'
    default:
      return 'Bank'
  }
}

export function getBrandWashBackground(primaryColor: string, isCC = false): string {
  const stop = hexToRgba(primaryColor, isCC ? 0.18 : 1)
  return isCC
    ? `radial-gradient(110% 90% at 95% 0%, ${stop} 0%, transparent 60%), linear-gradient(135deg, rgba(255,255,255,0.04) 0%, transparent 45%)`
    : `radial-gradient(115% 85% at 0% 0%, ${stop} 0%, transparent 65%)`
}

export function getBrandEdgeBackground(primaryColor: string): string {
  return `linear-gradient(90deg, ${primaryColor} 0%, ${hexToRgba(primaryColor, 0.35)} 72%, transparent 100%)`
}

export const ACCOUNT_CARD_INTERACTIVE_SURFACE =
  'relative overflow-hidden rounded-2xl border transition-[transform,box-shadow,border-color] duration-200 ease-out hover:scale-[1.01] active:scale-[0.995]'

export const ACCOUNT_CARD_STANDARD_SURFACE =
  'bg-white dark:bg-[#111827] border-slate-200/90 dark:border-slate-800/90 shadow-[0_1px_2px_rgba(15,23,42,0.04),inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.05)] hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-[0_10px_22px_-10px_rgba(15,23,42,0.12),0_2px_6px_-2px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.9)] dark:hover:shadow-[0_12px_26px_-10px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.07)]'

export const ACCOUNT_CARD_CC_SURFACE =
  'bg-gradient-to-br from-[#1C2332] via-[#131926] to-[#0B0F17] text-slate-50 border-slate-700/75 dark:border-slate-700/65 shadow-[0_6px_18px_-6px_rgba(15,23,42,0.45),inset_0_1px_0_rgba(255,255,255,0.12)] hover:border-slate-500/80 dark:hover:border-slate-600/80 hover:shadow-[0_14px_28px_-10px_rgba(15,23,42,0.6),inset_0_1px_0_rgba(255,255,255,0.16)]'

export const ACCOUNT_BALANCE_TEXT_CLASS =
  'font-mono tabular-nums tracking-[-0.03em] font-bold'

export const ACCOUNT_DEBT_BADGE_CLASS =
  'inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-rose-300 ring-1 ring-inset ring-rose-400/25'
