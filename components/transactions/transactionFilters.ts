import type { FlowType, Transaction } from '@/types'
import { FLOW_LABELS, accountLabel } from '@/components/transactions/transactionDisplay'
import { getMonthYearKey, resolveMonthDate } from '@/lib/formatters'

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

/** Filters from the /transactions query string: ?type=EXPENSE&category=Belanja. Unknown types are ignored. */
export function filtersFromParams(params: Pick<URLSearchParams, 'get'>): TransactionFilters {
  const type = params.get('type')
  return {
    ...DEFAULT_FILTERS,
    flow: type && Object.keys(FLOW_LABELS).includes(type) ? type : DEFAULT_FILTERS.flow,
    category: params.get('category') || DEFAULT_FILTERS.category,
  }
}

/** The month in ?month=YYYY-MM; today when it is missing, malformed or in the future. */
export function monthFromParams(params: Pick<URLSearchParams, 'get'>): Date {
  const now = new Date()
  const month = params.get('month') ?? ''
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || month > getMonthYearKey(now)) return now
  const [year, index] = month.split('-').map(Number)
  return resolveMonthDate(year, index - 1, now)
}

/** Link to one month of a category's expenses. The page shows a single month at a time. */
export function categoryExpensesHref(category: string, month: string): string {
  return `/transactions?${new URLSearchParams({ type: 'EXPENSE', category, month })}`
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
