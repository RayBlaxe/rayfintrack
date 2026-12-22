import type { FlowType, Transaction } from '@/types'
import { ACCOUNT_LABELS } from '@/lib/constants'

export const FLOW_LABELS: Record<FlowType, string> = {
  EXPENSE: 'Pengeluaran',
  INCOME: 'Pemasukan',
  TRANSFER_INTERNAL: 'Transfer',
}

/** Sign and color of an amount. Transfers only move money, so they stay neutral. */
export const AMOUNT_STYLE: Record<FlowType, { sign: string; className: string }> = {
  INCOME: { sign: '+', className: 'text-income' },
  EXPENSE: { sign: '−', className: 'text-expense' },
  TRANSFER_INTERNAL: { sign: '', className: 'text-muted-foreground' },
}

export function txTitle(txn: Transaction): string {
  return txn.merchant_name || txn.description || txn.category
}

export function accountLabel(account?: string | null): string {
  if (!account) return ''
  return ACCOUNT_LABELS[account] ?? account
}

/** "BCA", or "BCA → GoPay" for a transfer. */
export function walletLabel(txn: Transaction): string {
  return [txn.source_account, txn.destination_account].filter(Boolean).map(accountLabel).join(' → ')
}

/**
 * Time the transaction was recorded ("09.12"). transaction_date has no time, so
 * this is null for backdated rows, where created_at says nothing about the day.
 */
export function recordedTime(txn: Transaction): string | null {
  if (!txn.created_at) return null
  const created = new Date(txn.created_at)
  if (Number.isNaN(created.getTime())) return null
  const createdDay = created.toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' })
  if (createdDay !== txn.transaction_date) return null
  return created.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })
}
