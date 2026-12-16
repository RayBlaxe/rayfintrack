'use client'

import { useMemo } from 'react'
import { Account, Asset, BudgetWithSpending, Transaction, DashboardMetrics } from '@/types'
import { isDebtAccountName } from '@/lib/bankThemes'
import { getDaysRemainingInMonth } from '@/lib/formatters'

/**
 * useDashboardMetrics
 * Computes dashboard financial indicators.
 * Net Worth formula is consistent with Dompet (NetWorthHero):
 *   Net Worth = Liquid Assets + Non-Liquid Assets - CC Debt
 */
export function useDashboardMetrics(
  accounts: Account[],
  budgets: BudgetWithSpending[],
  transactions: Transaction[],
  date: Date = new Date(),
  assets: Asset[] = [],
  unpaidBillsThisMonth: number = 0
): DashboardMetrics {
  return useMemo(() => {
    // Net Worth calculation consistent with NetWorthHero:
    // 1. Liquid Assets: all non-credit-card accounts
    const liquidAssets = accounts
      .filter((a) => !isDebtAccountName(a.account_name))
      .reduce((sum, a) => sum + a.current_balance, 0)

    // 2. CC Debt: absolute negative balance of credit card / paylater accounts
    const ccDebt = accounts
      .filter((a) => isDebtAccountName(a.account_name))
      .reduce((sum, a) => sum + Math.abs(Math.min(a.current_balance, 0)), 0)

    // 3. Asset Value: only unlinked assets (account_id IS NULL) to prevent double-counting
    //    assets whose value already lives in accounts.current_balance
    const assetValue = (assets || [])
      .filter((a) => !a.account_id)
      .reduce((sum, a) => sum + (Number(a.value) || 0), 0)

    // Total Net Worth = liquidCash + assetValue(account_id IS NULL) - ccDebt
    const netWorth = liquidAssets + assetValue - ccDebt

    // Monthly totals from transactions
    let totalExpenseThisMonth = 0
    let totalIncomeThisMonth = 0
    for (const t of transactions) {
      if (t.flow_type === 'EXPENSE') totalExpenseThisMonth += t.amount
      else if (t.flow_type === 'INCOME') totalIncomeThisMonth += t.amount
    }

    // Budget totals
    const totalBudgetThisMonth = budgets.reduce((sum, b) => sum + b.limit_amount, 0)
    const budgetRemaining = Math.max(totalBudgetThisMonth - totalExpenseThisMonth, 0)
    const daysRemainingInMonth = getDaysRemainingInMonth(date)
    const reservedBills = Math.max(Number(unpaidBillsThisMonth) || 0, 0)
    const safeToSpendDaily =
      totalBudgetThisMonth > 0
        ? Math.max(budgetRemaining - reservedBills, 0) / Math.max(daysRemainingInMonth, 1)
        : (liquidAssets > 0 ? liquidAssets / Math.max(daysRemainingInMonth, 1) : 0)

    return {
      netWorth,
      liquidAssets,
      ccDebt,
      assetValue,
      totalExpenseThisMonth,
      totalIncomeThisMonth,
      totalBudgetThisMonth,
      budgetRemaining,
      daysRemainingInMonth,
      safeToSpendDaily,
      unpaidBillsThisMonth: reservedBills,
    }
  }, [accounts, budgets, transactions, date, assets, unpaidBillsThisMonth])
}
