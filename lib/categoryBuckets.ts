import {
  INCOME_CATEGORIES,
  INTERNAL_CATEGORIES,
  TRANSFER_CATEGORIES,
  NEEDS_CATEGORIES,
  WANTS_CATEGORIES,
} from './constants'
import type { FlowType } from '@/types'

export type ExpenseBucket = 'needs' | 'wants' | 'savings'
export type CategoryBucket = 'needs' | 'wants' | 'savings'

/** Categories that represent saving/investing rather than consumption. */
export const SAVINGS_CATEGORIES: string[] = ['Investasi', 'Tabungan', ...INTERNAL_CATEGORIES]

/**
 * Map an EXPENSE category to a 50/30/20 bucket.
 *
 * Custom categories use their configured `budget_bucket`; savings categories
 * (Investasi, Tabungan, or any custom category flagged as `savings`) are kept
 * out of Wants so they count toward the 20% savings pillar instead of inflating
 * discretionary spending. Needs + Wants + Savings = total expenses.
 */
export function resolveExpenseBucket(
  category: string,
  bucketMap?: Map<string, CategoryBucket>
): ExpenseBucket {
  const configured = bucketMap?.get(category)
  if (configured === 'needs' || configured === 'wants' || configured === 'savings') {
    return configured
  }
  if (NEEDS_CATEGORIES.includes(category)) return 'needs'
  if (WANTS_CATEGORIES.includes(category)) return 'wants'
  if (SAVINGS_CATEGORIES.includes(category)) return 'savings'
  return 'wants'
}

/**
 * Category picker filtering by cash-flow type:
 *  - EXPENSE hides income & internal-transfer categories
 *  - INCOME shows only income categories (+ Lainnya)
 *  - TRANSFER_INTERNAL shows only transfer categories
 * Internal categories are never offered.
 */
export function isCategoryAllowedForFlow(name: string, flowType: FlowType): boolean {
  if (INTERNAL_CATEGORIES.includes(name)) return false
  if (flowType === 'INCOME') {
    return INCOME_CATEGORIES.includes(name) || name === 'Lainnya'
  }
  if (flowType === 'TRANSFER_INTERNAL') {
    return TRANSFER_CATEGORIES.includes(name)
  }
  return !INCOME_CATEGORIES.includes(name) && !TRANSFER_CATEGORIES.includes(name)
}

export function defaultCategoryForFlow(flowType: FlowType): string {
  if (flowType === 'INCOME') return 'Pemasukan'
  if (flowType === 'TRANSFER_INTERNAL') return 'Transfer Internal'
  return 'Makanan & Minuman'
}
