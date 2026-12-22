/**
 * lib/financialEngine.ts
 * Quantitative Financial Engine for RayFin:
 * - Hybrid Baseline Denominator (B_eff) for 50/30/20 to prevent naive early-month cashflow timing mismatches
 * - Time-pacing analysis (Day of month vs budget consumption)
 * - 4-Pillar Composite Financial Health Score (0-100)
 */

import type { Account, Asset } from '@/types'
import { isDebtAccountName } from './bankThemes'
import { LOCAL_FINANCIAL_SETTINGS_KEY, userScopedKey } from './userSettings'

export interface NetWorthResult {
  /** Balance of every non credit card / paylater account. */
  liquidAssets: number
  /** Outstanding credit card / paylater debt, as a positive number. */
  ccDebt: number
  /** Value of the assets that count (see countsTowardNetWorth). */
  assetValue: number
  netWorth: number
}

/**
 * Whether an asset counts toward net worth:
 * - linked assets (account_id set) already live in that account's balance
 * - TERJUAL / DILIKUIDASI assets are no longer owned
 */
export function countsTowardNetWorth(asset: Pick<Asset, 'account_id' | 'status'>): boolean {
  return !asset.account_id && (asset.status ?? 'AKTIF') === 'AKTIF'
}

/** Single source of truth for net worth: liquid + counted assets − card debt. */
export function computeNetWorth(
  accounts: Pick<Account, 'account_name' | 'current_balance'>[],
  assets: Pick<Asset, 'account_id' | 'status' | 'value'>[]
): NetWorthResult {
  let liquidAssets = 0
  let ccDebt = 0
  for (const account of accounts) {
    const balance = Number(account.current_balance) || 0
    if (isDebtAccountName(account.account_name)) ccDebt += Math.abs(Math.min(balance, 0))
    else liquidAssets += balance
  }

  const assetValue = assets
    .filter(countsTowardNetWorth)
    .reduce((sum, asset) => sum + (Number(asset.value) || 0), 0)

  return { liquidAssets, ccDebt, assetValue, netWorth: liquidAssets + assetValue - ccDebt }
}

export interface Budget503020Result {
  effectiveBaseline: number
  baselineSource: 'USER_TARGET' | 'BUDGET_SUM' | 'REALIZED_INCOME' | 'DEFAULT'
  needsAmount: number
  wantsAmount: number
  savingsAmount: number
  needsTarget: number
  wantsTarget: number
  savingsTarget: number
  needsPctOfBaseline: number
  wantsPctOfBaseline: number
  savingsPctOfBaseline: number
  timeElapsedPct: number
  needsPacingStatus: 'ON_TRACK' | 'SLIGHTLY_AHEAD' | 'OVERPACING'
  savingsRate: number
  projectedRemainingBudget: number
}

export interface HealthScoreResult {
  score: number
  label: string
  color: string
  bg: string
  breakdown: {
    budgetAdherenceScore: number // max 35
    liquidityScore: number       // max 30
    liabilityScore: number       // max 20
    savingsScore: number         // max 15
  }
}

function normalizePositiveAmount(value: number | null | undefined): number | null {
  if (value === null || value === undefined) return null
  const num = Number(value)
  return Number.isFinite(num) && num > 0 ? num : null
}

/** Offline cache of the income target; read back via readLocalUserSettings(). */
export function setStoredEstimatedIncome(userId: string | null | undefined, amount: number): void {
  if (typeof window === 'undefined' || !userId) return
  try {
    const payload = {
      estimatedMonthlyIncome: amount,
      updatedAt: new Date().toISOString(),
    }
    localStorage.setItem(
      userScopedKey(LOCAL_FINANCIAL_SETTINGS_KEY, userId),
      JSON.stringify(payload)
    )
  } catch (e) {
    console.warn('Error saving income setting:', e)
  }
}

/**
 * Custom 50/30/20 baseline resolution. Pass `custom_baseline` from
 * useUserSettings(), which already merges the cloud value with this user's
 * offline cache.
 */
export function resolveCustomBaseline(
  customBaseline?: number | null
): number | undefined {
  return normalizePositiveAmount(customBaseline) ?? undefined
}

/**
 * Calculates Effective Baseline Denominator (B_eff).
 * Each source reports exactly the number it represents (no silent max() override):
 *   1. USER_TARGET    — the user's explicit target (always wins)
 *   2. BUDGET_SUM     — the real sum of this month's category budgets
 *   3. REALIZED_INCOME — income recorded this month
 *   4. DEFAULT        — Rp 5.000.000 placeholder, labelled as default in the UI
 */
export function getEffectiveBaseline(
  totalBudgetLimit: number,
  realizedIncome: number,
  userEstimatedIncome?: number | null
): { baseline: number; source: 'USER_TARGET' | 'BUDGET_SUM' | 'REALIZED_INCOME' | 'DEFAULT' } {
  if (userEstimatedIncome && userEstimatedIncome > 0) {
    return { baseline: userEstimatedIncome, source: 'USER_TARGET' }
  }

  if (totalBudgetLimit && totalBudgetLimit > 0) {
    return { baseline: totalBudgetLimit, source: 'BUDGET_SUM' }
  }

  if (realizedIncome && realizedIncome > 0) {
    return { baseline: realizedIncome, source: 'REALIZED_INCOME' }
  }

  return { baseline: 5000000, source: 'DEFAULT' }
}

/**
 * Evaluates the 50/30/20 Rule against the Effective Baseline
 */
export function compute503020(
  needsAmount: number,
  wantsAmount: number,
  totalBudgetLimit: number,
  realizedIncome: number,
  currentDay: number,
  daysInMonth: number,
  customBaseline?: number,
  savingsSpent = 0
): Budget503020Result {
  const { baseline, source } = normalizePositiveAmount(customBaseline)
    ? { baseline: normalizePositiveAmount(customBaseline) as number, source: 'USER_TARGET' as const }
    : getEffectiveBaseline(totalBudgetLimit, realizedIncome)

  const effectiveBaseline = baseline > 0 ? baseline : 5000000

  const needsTarget = effectiveBaseline * 0.5
  const wantsTarget = effectiveBaseline * 0.3
  const savingsTarget = effectiveBaseline * 0.2

  const needsPctOfBaseline = (needsAmount / effectiveBaseline) * 100
  const wantsPctOfBaseline = (wantsAmount / effectiveBaseline) * 100

  // EXPENSE transactions bucketed as savings (Investasi, Tabungan) are
  // earmarked savings, not consumption: they don't eat the wants budget and
  // they count toward the 20% savings pillar.
  const savingsSpentSafe = Math.max(savingsSpent, 0)
  const budgetSpent = needsAmount + wantsAmount
  const totalOutflow = budgetSpent + savingsSpentSafe
  const projectedRemainingBudget = Math.max(effectiveBaseline - budgetSpent, 0)
  const savingsAmount = savingsSpentSafe + Math.max(realizedIncome - totalOutflow, 0)
  const savingsPctOfBaseline = (savingsAmount / effectiveBaseline) * 100

  // Time-pacing
  const timeElapsedPct = (currentDay / Math.max(daysInMonth, 1)) * 100
  // In the first 10 days, front-loaded bills (kos, listrik, servis) get an extra 20% allowance
  const frontLoadBuffer = currentDay <= 10 ? 20 : 5
  const expectedPaceNeedsPct = (timeElapsedPct * 0.5) + frontLoadBuffer

  let needsPacingStatus: 'ON_TRACK' | 'SLIGHTLY_AHEAD' | 'OVERPACING' = 'ON_TRACK'
  if (needsPctOfBaseline > 50) {
    needsPacingStatus = 'OVERPACING'
  } else if (needsPctOfBaseline > expectedPaceNeedsPct) {
    needsPacingStatus = 'SLIGHTLY_AHEAD'
  }

  // Normalized savings rate (bounded to -100% to +100%) — investing counts as saving
  const savingsRate = realizedIncome > 0
    ? Math.max(Math.min(((realizedIncome - budgetSpent) / realizedIncome) * 100, 100), -100)
    : 0

  return {
    effectiveBaseline,
    baselineSource: source,
    needsAmount,
    wantsAmount,
    savingsAmount,
    needsTarget,
    wantsTarget,
    savingsTarget,
    needsPctOfBaseline,
    wantsPctOfBaseline,
    savingsPctOfBaseline,
    timeElapsedPct,
    needsPacingStatus,
    savingsRate,
    projectedRemainingBudget,
  }
}

/**
 * 4-Pillar Composite Financial Health Score (0–100)
 * 1. Budget & 50/30/20 Adherence: max 35 pts
 * 2. Liquidity & Emergency Runway: max 30 pts
 * 3. Debt & Liability Ratio: max 20 pts
 * 4. Savings & Investment Execution: max 15 pts
 */
export function computeFinancialHealthScore(
  needsAmount: number,
  wantsAmount: number,
  totalExpense: number,
  effectiveBaseline: number,
  liquidAssets: number,
  ccDebt: number,
  totalPersonalDebt: number,
  assetValue: number,
  isNewUserWithoutActivity?: boolean,
  historicalMonthlyExpense?: number | null
): HealthScoreResult {
  // If user is brand new with no transactions and no budget/income activity
  if (isNewUserWithoutActivity || (totalExpense === 0 && liquidAssets <= 0 && assetValue === 0 && (ccDebt + totalPersonalDebt) === 0)) {
    return {
      score: 0,
      label: 'BELUM ADA DATA',
      color: '#94A3B8',
      bg: 'rgba(148,163,184,0.12)',
      breakdown: {
        budgetAdherenceScore: 0,
        liquidityScore: 0,
        liabilityScore: 0,
        savingsScore: 0,
      },
    }
  }

  // 1. Budget Adherence (35 pts)
  const needsCap = effectiveBaseline * 0.5
  const wantsCap = effectiveBaseline * 0.3
  let budgetScore = 35
  if (needsAmount > needsCap) {
    const overPct = ((needsAmount - needsCap) / needsCap) * 100
    budgetScore -= Math.min(overPct * 0.5, 20)
  }
  if (wantsAmount > wantsCap) {
    const overPct = ((wantsAmount - wantsCap) / wantsCap) * 100
    budgetScore -= Math.min(overPct * 0.4, 15)
  }
  budgetScore = Math.max(Math.round(budgetScore), 5)

  // 2. Liquidity & Runway (30 pts)
  // Use the historical average of COMPLETE past months when available — never
  // the partial current month. Without any history, fall back to the budget
  // baseline and cap the score so no one is called "EXCELLENT" on zero data.
  const hasHistoricalBaseline = !!historicalMonthlyExpense && historicalMonthlyExpense > 0
  const monthlyExpenseBaseline = hasHistoricalBaseline
    ? (historicalMonthlyExpense as number)
    : Math.max(effectiveBaseline * 0.8, 0)
  const runwayMonths = monthlyExpenseBaseline > 0 ? liquidAssets / monthlyExpenseBaseline : 0
  let liquidityScore = 0
  if (runwayMonths >= 6) liquidityScore = 30
  else if (runwayMonths >= 3) liquidityScore = 24
  else if (runwayMonths >= 1) liquidityScore = 18
  else if (runwayMonths >= 0.5) liquidityScore = 12
  else liquidityScore = Math.max(Math.round(runwayMonths * 20), 4)
  if (!hasHistoricalBaseline) liquidityScore = Math.min(liquidityScore, 18)

  // 3. Debt & Liability Ratio (20 pts)
  const totalDebts = ccDebt + totalPersonalDebt
  const debtRatio = effectiveBaseline > 0 ? totalDebts / (effectiveBaseline * 3) : 1
  let liabilityScore = 20
  if (debtRatio > 0.8) liabilityScore = 6
  else if (debtRatio > 0.5) liabilityScore = 11
  else if (debtRatio > 0.2) liabilityScore = 16
  else liabilityScore = 20

  // 4. Savings & Asset Execution (15 pts)
  let savingsScore = 0
  if (assetValue >= effectiveBaseline * 2) savingsScore = 15
  else if (assetValue >= effectiveBaseline) savingsScore = 12
  else if (assetValue > 0) savingsScore = 8
  else savingsScore = 4

  const totalScore = Math.min(Math.max(budgetScore + liquidityScore + liabilityScore + savingsScore, 0), 100)

  let label = 'PERLU PERBAIKAN'
  let color = '#DC2626'
  let bg = 'rgba(220,38,38,0.12)'

  if (totalScore >= 80) {
    label = 'SANGAT BAGUS'
    color = '#10B981'
    bg = 'rgba(16,185,129,0.12)'
  } else if (totalScore >= 60) {
    label = 'CUKUP BAIK'
    color = '#0D9488'
    bg = 'rgba(13,148,136,0.12)'
  } else if (totalScore >= 40) {
    label = 'WASPADA'
    color = '#D97706'
    bg = 'rgba(217,119,6,0.12)'
  }

  return {
    score: totalScore,
    label,
    color,
    bg,
    breakdown: {
      budgetAdherenceScore: budgetScore,
      liquidityScore,
      liabilityScore,
      savingsScore,
    },
  }
}
