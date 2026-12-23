'use client'

import { useMemo } from 'react'
import { Account, Asset, BudgetWithSpending, Transaction, DashboardMetrics } from '@/types'
import { excludeBalanceAdjustments } from '@/lib/constants'
import { computeNetWorth } from '@/lib/financialEngine'
import { getDaysRemainingInMonth } from '@/lib/formatters'

/**
 * useDashboardMetrics
 * Computes dashboard financial indicators. Net worth comes from the shared
 * computeNetWorth() helper so it always matches Dompet and Profil.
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
    const { liquidAssets, ccDebt, assetValue, netWorth } = computeNetWorth(accounts, assets)

    // Monthly totals from transactions
    let totalExpenseThisMonth = 0
    let totalIncomeThisMonth = 0
    for (const t of excludeBalanceAdjustments(transactions)) {
      if (t.flow_type === 'EXPENSE') totalExpenseThisMonth += t.amount
      else if (t.flow_type === 'INCOME') totalIncomeThisMonth += t.amount
    }

    // Budget totals
    const totalBudgetThisMonth = budgets.reduce((sum, b) => sum + b.limit_amount, 0)
    const budgetRemaining = Math.max(totalBudgetThisMonth - totalExpenseThisMonth, 0)
    const daysRemainingInMonth = getDaysRemainingInMonth(date)
    const reservedBills = Math.max(Number(unpaidBillsThisMonth) || 0, 0)
    // With a budget: what is left of it after spending and unpaid bills, spread
    // over the remaining days. Deliberately NOT clamped at 0 — a negative value
    // is the overbudget signal. Without a budget: liquid cash spread over the
    // remaining days (bills not subtracted; the hero says so).
    const hasBudget = totalBudgetThisMonth > 0
    // In cents, so a summed float can't turn "nothing left" into overbudget.
    const budgetBalance = Math.round((totalBudgetThisMonth - totalExpenseThisMonth - reservedBills) * 100) / 100
    const overBudgetAmount = hasBudget ? Math.max(-budgetBalance, 0) : 0
    const budgetExhausted = hasBudget && budgetBalance === 0
    const safeToSpendDaily =
      (hasBudget ? budgetBalance : Math.max(liquidAssets, 0)) / daysRemainingInMonth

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
      overBudgetAmount,
      budgetExhausted,
      unpaidBillsThisMonth: reservedBills,
    }
  }, [accounts, budgets, transactions, date, assets, unpaidBillsThisMonth])
}
