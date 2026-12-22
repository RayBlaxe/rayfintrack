import type { FlowType, Transaction } from '@/types'
import { FLOW_LABELS, accountLabel } from '@/components/transactions/transactionDisplay'

export type TransactionSort = 'DATE_DESC' | 'DATE_ASC' | 'AMOUNT_DESC'

export interface TransactionFilters {
  query: string
  /** FlowType, category and account_name; 'ALL' means no filter. */
  flow: string
  category: string
  account: string
  sort: TransactionSort
}

export const DEFAULT_FILTERS: TransactionFilters = {
  query: '',
  flow: 'ALL',
  category: 'ALL',
  account: 'ALL',
  sort: 'DATE_DESC',
}

export interface ActiveFilter {
  key: 'query' | 'flow' | 'category' | 'account'
  label: string
}

/** Filters currently narrowing the list. Sorting isn't one of them. */
export function getActiveFilters(filters: TransactionFilters): ActiveFilter[] {
  const active: ActiveFilter[] = []
  const query = filters.query.trim()
  if (query) active.push({ key: 'query', label: `Kata kunci: ${query}` })
  if (filters.flow !== 'ALL') {
    active.push({ key: 'flow', label: `Jenis: ${FLOW_LABELS[filters.flow as FlowType] ?? filters.flow}` })
  }
  if (filters.category !== 'ALL') active.push({ key: 'category', label: `Kategori: ${filters.category}` })
  if (filters.account !== 'ALL') active.push({ key: 'account', label: `Dompet: ${accountLabel(filters.account)}` })
  return active
}

export function applyTransactionFilters(transactions: Transaction[], filters: TransactionFilters): Transaction[] {
  const q = filters.query.trim().toLowerCase()
  const qDigits = q.replace(/[^0-9]/g, '')

  const matchesQuery = (tx: Transaction) => {
    if (!q) return true
    const haystack = [
      tx.description,
      tx.merchant_name,
      tx.category,
      tx.source_account,
      accountLabel(tx.source_account),
      tx.destination_account,
      accountLabel(tx.destination_account),
    ]
    if (haystack.some((text) => text?.toLowerCase().includes(q))) return true
    return qDigits.length > 0 && String(Math.round(tx.amount ?? 0)).includes(qDigits)
  }

  return transactions
    .filter(
      (tx) =>
        (filters.flow === 'ALL' || tx.flow_type === filters.flow) &&
        (filters.category === 'ALL' || tx.category === filters.category) &&
        (filters.account === 'ALL' ||
          tx.source_account === filters.account ||
          tx.destination_account === filters.account) &&
        matchesQuery(tx)
    )
    .sort((a, b) => {
      if (filters.sort === 'AMOUNT_DESC') return b.amount - a.amount
      const byDate = a.transaction_date.localeCompare(b.transaction_date)
      return filters.sort === 'DATE_DESC' ? -byDate : byDate
    })
}
