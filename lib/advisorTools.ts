import { Type, type FunctionDeclaration } from '@google/genai'
import type { SupabaseClient } from '@supabase/supabase-js'
import { isDebtAccountName } from '@/lib/bankThemes'
import { excludeBalanceAdjustments, isBalanceAdjustment } from '@/lib/constants'
import { countsTowardNetWorth } from '@/lib/financialEngine'

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/
const VALID_FLOW_TYPES = new Set(['EXPENSE', 'INCOME', 'TRANSFER_INTERNAL'])
const MAX_QUERY_LIMIT = 100
const DEFAULT_QUERY_LIMIT = 50
const MAX_DATE_RANGE_DAYS = 400
const MS_PER_DAY = 24 * 60 * 60 * 1000
const MAX_TOOL_BLOCK_CHARS = 32_000

export interface ToolExecutionRecord {
  name: string
  args: Record<string, unknown>
  result: Record<string, unknown>
}

export interface ParsedAdvisorPayload {
  type: 'TRANSACTION' | 'TEXT'
  content: string
  draft?: Record<string, unknown>
  drafts?: Record<string, unknown>[]
  [key: string]: unknown
}

export const ANALYTICAL_TOOLS_SYSTEM_RULE =
  'ATURAN PERANGKAT ANALITIS: Untuk pertanyaan analitis (tren, perbandingan bulan, anomali, proyeksi, target dana), WAJIB memanggil tool yang relevan sebelum menjawab. Jangan pernah mengarang angka. Jika tool tidak mengembalikan data yang cukup, katakan apa adanya dan sebutkan data yang tersedia.'

export const ADVISOR_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'query_transactions',
    description:
      'Mengambil daftar transaksi milik pengguna dalam rentang tanggal tertentu (nominal dalam IDR). Mendukung filter kategori, merchant/deskripsi, jenis arus kas, dan batas jumlah data (default 50, maksimal 100, rentang maksimal 400 hari). Baris dengan is_balance_adjustment = true adalah koreksi saldo dompet, bukan pemasukan atau pengeluaran: jangan ikut dijumlahkan.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        start_date: {
          type: Type.STRING,
          description: 'Tanggal awal inklusif format YYYY-MM-DD (contoh: 2026-11-01).',
        },
        end_date: {
          type: Type.STRING,
          description: 'Tanggal akhir inklusif format YYYY-MM-DD (contoh: 2026-12-08).',
        },
        category: {
          type: Type.STRING,
          description: 'Opsional. Filter kategori transaksi (contoh: Makanan & Minuman, Transportasi).',
        },
        merchant: {
          type: Type.STRING,
          description: 'Opsional. Filter nama merchant atau kata kunci deskripsi transaksi.',
        },
        flow_type: {
          type: Type.STRING,
          enum: ['EXPENSE', 'INCOME', 'TRANSFER_INTERNAL'],
          description: 'Opsional. Filter jenis arus kas: EXPENSE, INCOME, atau TRANSFER_INTERNAL.',
        },
        limit: {
          type: Type.INTEGER,
          description: 'Opsional. Jumlah maksimal transaksi yang dikembalikan (default 50, maksimal 100).',
        },
      },
      required: ['start_date', 'end_date'],
    },
  },
  {
    name: 'compare_months',
    description:
      'Membandingkan ringkasan keuangan antara dua bulan (format YYYY-MM) milik pengguna dalam IDR: total pemasukan, total pengeluaran, rasio tabungan (savings rate), selisih per kategori, dan 5 kategori pengeluaran terbesar pada masing-masing bulan.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        month_a: {
          type: Type.STRING,
          description: 'Bulan pertama (baseline) dalam format YYYY-MM (contoh: 2026-11).',
        },
        month_b: {
          type: Type.STRING,
          description: 'Bulan kedua yang dibandingkan terhadap month_a dalam format YYYY-MM (contoh: 2026-12).',
        },
      },
      required: ['month_a', 'month_b'],
    },
  },
  {
    name: 'get_goals_and_assets',
    description:
      'Mengambil daftar target dana (goals) beserta progresnya, aset non-rekening (account_id IS NULL) dikelompokkan berdasarkan jenis aset agar tidak terhitung ganda dengan saldo akun, serta saldo seluruh rekening/dompet pengguna saat ini dalam IDR.',
  },
  {
    name: 'get_spending_anomalies',
    description:
      'Mendeteksi anomali pengeluaran pada bulan tertentu (format YYYY-MM) dibandingkan rata-rata bergerak 3 bulan sebelumnya (nominal dalam IDR). Mengembalikan maksimal 3 merchant dan 3 kategori teratas yang pengeluarannya melebihi rata-rata 3 bulan sebelumnya beserta rasio terhadap rata-rata.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        month_year: {
          type: Type.STRING,
          description: 'Bulan target analisis anomali dalam format YYYY-MM (contoh: 2026-12).',
        },
      },
      required: ['month_year'],
    },
  },
]

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

function parseIsoDateUtc(dateStr: string): Date | null {
  if (!DATE_RE.test(dateStr)) return null
  const [y, m, d] = dateStr.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null
  }
  return dt
}

function formatIsoDateUtc(dt: Date): string {
  const y = dt.getUTCFullYear()
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0')
  const d = String(dt.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function getMonthBounds(monthYear: string): { start: string; end: string; year: number; month: number } | null {
  if (!MONTH_RE.test(monthYear)) return null
  const [year, month] = monthYear.split('-').map(Number)
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return {
    year,
    month,
    start: `${monthYear}-01`,
    end: `${monthYear}-${String(lastDay).padStart(2, '0')}`,
  }
}

function getPreviousMonths(monthYear: string, count: number): string[] {
  const [year, month] = monthYear.split('-').map(Number)
  const months: string[] = []
  for (let i = count; i >= 1; i--) {
    const dt = new Date(Date.UTC(year, month - 1 - i, 1))
    const ym = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`
    months.push(ym)
  }
  return months
}

function escapeLikePattern(input: string): string {
  return input.replace(/[\\%_]/g, (ch) => `\\${ch}`)
}

function sanitizePostgrestOrTerm(input: string): string {
  return escapeLikePattern(input.replace(/[,()]/g, ' ').trim())
}

async function runQueryTransactions(
  sb: SupabaseClient,
  userId: string,
  args: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const rawStart = typeof args.start_date === 'string' ? args.start_date.trim() : ''
  const rawEnd = typeof args.end_date === 'string' ? args.end_date.trim() : ''
  const startDt = parseIsoDateUtc(rawStart)
  const endDt = parseIsoDateUtc(rawEnd)

  if (!startDt || !endDt) {
    return {
      currency: 'IDR',
      error: 'Format start_date dan end_date harus YYYY-MM-DD yang valid.',
    }
  }

  if (startDt.getTime() > endDt.getTime()) {
    return {
      currency: 'IDR',
      error: 'start_date tidak boleh lebih besar dari end_date.',
    }
  }

  let effectiveStart = rawStart
  let rangeClamped = false
  const dayDiff = Math.floor((endDt.getTime() - startDt.getTime()) / MS_PER_DAY)
  if (dayDiff > MAX_DATE_RANGE_DAYS) {
    const clampedStartDt = new Date(endDt.getTime() - MAX_DATE_RANGE_DAYS * MS_PER_DAY)
    effectiveStart = formatIsoDateUtc(clampedStartDt)
    rangeClamped = true
  }

  const parsedLimit = Number(args.limit)
  const effectiveLimit = Number.isFinite(parsedLimit) && parsedLimit > 0
    ? Math.min(Math.trunc(parsedLimit), MAX_QUERY_LIMIT)
    : DEFAULT_QUERY_LIMIT

  const category = typeof args.category === 'string' ? args.category.trim() : ''
  const merchant = typeof args.merchant === 'string' ? args.merchant.trim() : ''
  const flowType = typeof args.flow_type === 'string' ? args.flow_type.trim().toUpperCase() : ''

  let query = sb
    .from('transactions')
    .select('transaction_date, flow_type, category, amount, merchant_name, description, source_account, raw_prompt')
    .eq('user_id', userId)
    .gte('transaction_date', effectiveStart)
    .lte('transaction_date', rawEnd)
    .order('transaction_date', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(effectiveLimit + 1)

  if (category) {
    query = query.ilike('category', escapeLikePattern(category))
  }

  if (merchant) {
    const safeMerchant = sanitizePostgrestOrTerm(merchant)
    if (safeMerchant) {
      query = query.or(`merchant_name.ilike.%${safeMerchant}%,description.ilike.%${safeMerchant}%`)
    }
  }

  if (flowType && VALID_FLOW_TYPES.has(flowType)) {
    query = query.eq('flow_type', flowType)
  }

  const { data, error } = await query
  if (error) {
    throw new Error(`query_transactions failed: ${error.message}`)
  }

  const rows = data ?? []
  const hasMore = rows.length > effectiveLimit
  const sliced = rows.slice(0, effectiveLimit)

  let totalExpense = 0
  let totalIncome = 0
  let totalTransfer = 0

  const transactions = sliced.map((row) => {
    const amount = Number(row.amount) || 0
    const isAdjustment = isBalanceAdjustment(row)
    if (!isAdjustment) {
      if (row.flow_type === 'EXPENSE') totalExpense += amount
      else if (row.flow_type === 'INCOME') totalIncome += amount
      else if (row.flow_type === 'TRANSFER_INTERNAL') totalTransfer += amount
    }

    return {
      transaction_date: row.transaction_date,
      flow_type: row.flow_type,
      category: row.category,
      amount,
      merchant_name: row.merchant_name ?? null,
      description: row.description ?? '',
      source_account: row.source_account ?? 'OTHER',
      ...(isAdjustment && { is_balance_adjustment: true }),
    }
  })

  return {
    currency: 'IDR',
    start_date: effectiveStart,
    end_date: rawEnd,
    range_clamped_to_400_days: rangeClamped,
    applied_limit: effectiveLimit,
    returned_count: transactions.length,
    has_more: hasMore,
    returned_totals: {
      total_expense: round2(totalExpense),
      total_income: round2(totalIncome),
      total_transfer: round2(totalTransfer),
    },
    transactions,
  }
}

interface MonthSummary {
  month: string
  total_income: number
  total_expense: number
  net_cashflow: number
  savings_rate_pct: number | null
  transaction_count: number
  top_5_categories: { category: string; amount: number; share_of_expense_pct: number }[]
  by_category: Record<string, number>
}

function summarizeMonthRows(
  month: string,
  rows: { flow_type: string; category: string; amount: number | string }[]
): MonthSummary {
  let totalIncome = 0
  let totalExpense = 0
  const byCategory: Record<string, number> = {}

  for (const row of rows) {
    const amount = Number(row.amount) || 0
    if (row.flow_type === 'INCOME') {
      totalIncome += amount
    } else if (row.flow_type === 'EXPENSE') {
      totalExpense += amount
      const cat = row.category || 'Lainnya'
      byCategory[cat] = (byCategory[cat] ?? 0) + amount
    }
  }

  const netCashflow = totalIncome - totalExpense
  const savingsRatePct = totalIncome > 0 ? round2((netCashflow / totalIncome) * 100) : null

  const top5 = Object.entries(byCategory)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([category, amount]) => ({
      category,
      amount: round2(amount),
      share_of_expense_pct: totalExpense > 0 ? round2((amount / totalExpense) * 100) : 0,
    }))

  return {
    month,
    total_income: round2(totalIncome),
    total_expense: round2(totalExpense),
    net_cashflow: round2(netCashflow),
    savings_rate_pct: savingsRatePct,
    transaction_count: rows.length,
    top_5_categories: top5,
    by_category: byCategory,
  }
}

async function runCompareMonths(
  sb: SupabaseClient,
  userId: string,
  args: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const monthA = typeof args.month_a === 'string' ? args.month_a.trim() : ''
  const monthB = typeof args.month_b === 'string' ? args.month_b.trim() : ''

  const boundsA = getMonthBounds(monthA)
  const boundsB = getMonthBounds(monthB)

  if (!boundsA || !boundsB) {
    return {
      currency: 'IDR',
      error: 'Format month_a dan month_b harus YYYY-MM yang valid (contoh: 2026-11).',
    }
  }

  const [resA, resB] = await Promise.all([
    sb
      .from('transactions')
      .select('flow_type, category, amount, raw_prompt')
      .eq('user_id', userId)
      .gte('transaction_date', boundsA.start)
      .lte('transaction_date', boundsA.end),
    sb
      .from('transactions')
      .select('flow_type, category, amount, raw_prompt')
      .eq('user_id', userId)
      .gte('transaction_date', boundsB.start)
      .lte('transaction_date', boundsB.end),
  ])

  if (resA.error) throw new Error(`compare_months (${monthA}) failed: ${resA.error.message}`)
  if (resB.error) throw new Error(`compare_months (${monthB}) failed: ${resB.error.message}`)

  const summaryA = summarizeMonthRows(monthA, excludeBalanceAdjustments(resA.data ?? []))
  const summaryB = summarizeMonthRows(monthB, excludeBalanceAdjustments(resB.data ?? []))

  const allCategories = Array.from(
    new Set([...Object.keys(summaryA.by_category), ...Object.keys(summaryB.by_category)])
  )

  const perCategoryDelta = allCategories
    .map((category) => {
      const amountA = round2(summaryA.by_category[category] ?? 0)
      const amountB = round2(summaryB.by_category[category] ?? 0)
      const delta = round2(amountB - amountA)
      const changePct = amountA > 0 ? round2((delta / amountA) * 100) : null
      return {
        category,
        month_a_amount: amountA,
        month_b_amount: amountB,
        delta,
        change_pct: changePct,
      }
    })
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))

  const incomeDelta = round2(summaryB.total_income - summaryA.total_income)
  const expenseDelta = round2(summaryB.total_expense - summaryA.total_expense)
  const savingsRateDeltaPp =
    summaryA.savings_rate_pct !== null && summaryB.savings_rate_pct !== null
      ? round2(summaryB.savings_rate_pct - summaryA.savings_rate_pct)
      : null

  return {
    currency: 'IDR',
    delta_direction: `${monthB} dikurangi ${monthA}`,
    month_a: {
      month: summaryA.month,
      total_income: summaryA.total_income,
      total_expense: summaryA.total_expense,
      net_cashflow: summaryA.net_cashflow,
      savings_rate_pct: summaryA.savings_rate_pct,
      transaction_count: summaryA.transaction_count,
      top_5_categories: summaryA.top_5_categories,
    },
    month_b: {
      month: summaryB.month,
      total_income: summaryB.total_income,
      total_expense: summaryB.total_expense,
      net_cashflow: summaryB.net_cashflow,
      savings_rate_pct: summaryB.savings_rate_pct,
      transaction_count: summaryB.transaction_count,
      top_5_categories: summaryB.top_5_categories,
    },
    comparison: {
      income_delta: incomeDelta,
      income_change_pct: summaryA.total_income > 0 ? round2((incomeDelta / summaryA.total_income) * 100) : null,
      expense_delta: expenseDelta,
      expense_change_pct: summaryA.total_expense > 0 ? round2((expenseDelta / summaryA.total_expense) * 100) : null,
      savings_rate_delta_pp: savingsRateDeltaPp,
      per_category_delta: perCategoryDelta,
    },
  }
}

async function runGetGoalsAndAssets(
  sb: SupabaseClient,
  userId: string
): Promise<Record<string, unknown>> {
  const [goalsRes, assetsRes, accountsRes] = await Promise.all([
    sb
      .from('goals')
      .select('title, target_amount, current_amount, deadline, category, is_achieved')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
    sb
      .from('assets')
      // '*' rather than a column list: `status` is not in the committed
      // migrations, and naming a missing column would fail the whole tool.
      .select('*')
      .eq('user_id', userId)
      .is('account_id', null)
      .order('asset_type', { ascending: true }),
    sb
      .from('accounts')
      .select('account_name, current_balance')
      .eq('user_id', userId)
      .order('account_name', { ascending: true }),
  ])

  if (goalsRes.error) throw new Error(`get_goals_and_assets (goals) failed: ${goalsRes.error.message}`)
  if (assetsRes.error) throw new Error(`get_goals_and_assets (assets) failed: ${assetsRes.error.message}`)
  if (accountsRes.error) throw new Error(`get_goals_and_assets (accounts) failed: ${accountsRes.error.message}`)

  const goals = (goalsRes.data ?? []).map((g) => {
    const target = Number(g.target_amount) || 0
    const current = Number(g.current_amount) || 0
    return {
      name: g.title,
      target: round2(target),
      current: round2(current),
      remaining: round2(Math.max(target - current, 0)),
      deadline: g.deadline ?? null,
      progress_pct: target > 0 ? round2((current / target) * 100) : 0,
      category: g.category ?? 'OTHER',
      is_achieved: Boolean(g.is_achieved),
    }
  })

  // Same rule as the app's net worth: unlinked assets that are still owned.
  const unlinkedAssets = (assetsRes.data ?? []).filter(countsTowardNetWorth)
  const assetsByType: Record<
    string,
    { total_value: number; count: number; items: { asset_name: string; value: number; notes: string | null }[] }
  > = {}

  let unlinkedAssetsTotal = 0
  for (const asset of unlinkedAssets) {
    const typeKey = asset.asset_type || 'LAINNYA'
    const val = Number(asset.value) || 0
    unlinkedAssetsTotal += val
    if (!assetsByType[typeKey]) {
      assetsByType[typeKey] = { total_value: 0, count: 0, items: [] }
    }
    assetsByType[typeKey].total_value = round2(assetsByType[typeKey].total_value + val)
    assetsByType[typeKey].count += 1
    assetsByType[typeKey].items.push({
      asset_name: asset.asset_name,
      value: round2(val),
      notes: asset.notes ?? null,
    })
  }

  let liquidAccountsTotal = 0
  let ccDebtTotal = 0
  const accounts = (accountsRes.data ?? []).map((acc) => {
    const balance = Number(acc.current_balance) || 0
    const isCreditCard = isDebtAccountName(acc.account_name)
    if (isCreditCard) {
      ccDebtTotal += Math.abs(Math.min(balance, 0))
    } else {
      liquidAccountsTotal += balance
    }
    return {
      account_name: acc.account_name,
      current_balance: round2(balance),
      is_credit_card: isCreditCard,
    }
  })

  const estimatedNetWorth = liquidAccountsTotal + unlinkedAssetsTotal - ccDebtTotal

  return {
    currency: 'IDR',
    goals,
    unlinked_assets_note: 'Hanya aset AKTIF dengan account_id IS NULL yang dihitung di assets_by_type agar tidak terhitung ganda dengan saldo rekening; aset TERJUAL/DILIKUIDASI tidak dihitung.',
    assets_by_type: assetsByType,
    accounts,
    totals: {
      liquid_accounts_balance: round2(liquidAccountsTotal),
      credit_card_debt: round2(ccDebtTotal),
      unlinked_assets_total: round2(unlinkedAssetsTotal),
      estimated_net_worth: round2(estimatedNetWorth),
    },
  }
}

async function runGetSpendingAnomalies(
  sb: SupabaseClient,
  userId: string,
  args: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const monthYear = typeof args.month_year === 'string' ? args.month_year.trim() : ''
  const targetBounds = getMonthBounds(monthYear)

  if (!targetBounds) {
    return {
      currency: 'IDR',
      error: 'Format month_year harus YYYY-MM yang valid (contoh: 2026-12).',
    }
  }

  const baselineMonths = getPreviousMonths(monthYear, 3)
  const baselineStart = `${baselineMonths[0]}-01`

  const { data, error } = await sb
    .from('transactions')
    .select('transaction_date, category, merchant_name, amount, raw_prompt')
    .eq('user_id', userId)
    .eq('flow_type', 'EXPENSE')
    .gte('transaction_date', baselineStart)
    .lte('transaction_date', targetBounds.end)

  if (error) {
    throw new Error(`get_spending_anomalies failed: ${error.message}`)
  }

  const rows = excludeBalanceAdjustments(data ?? [])
  const baselineMonthSet = new Set(baselineMonths)
  const activeBaselineMonths = new Set<string>()

  let targetTotal = 0
  let baselineTotal = 0

  const targetCategoryTotals: Record<string, number> = {}
  const baselineCategoryTotals: Record<string, number> = {}

  const targetMerchantTotals: Record<string, { label: string; amount: number }> = {}
  const baselineMerchantTotals: Record<string, { label: string; amount: number }> = {}

  for (const row of rows) {
    const ym = typeof row.transaction_date === 'string' ? row.transaction_date.slice(0, 7) : ''
    const amount = Number(row.amount) || 0
    const category = row.category || 'Lainnya'
    const merchantRaw = typeof row.merchant_name === 'string' ? row.merchant_name.trim() : ''
    const merchantKey = merchantRaw.toLowerCase()

    if (ym === monthYear) {
      targetTotal += amount
      targetCategoryTotals[category] = (targetCategoryTotals[category] ?? 0) + amount
      if (merchantKey) {
        if (!targetMerchantTotals[merchantKey]) {
          targetMerchantTotals[merchantKey] = { label: merchantRaw, amount: 0 }
        }
        targetMerchantTotals[merchantKey].amount += amount
      }
    } else if (baselineMonthSet.has(ym)) {
      activeBaselineMonths.add(ym)
      baselineTotal += amount
      baselineCategoryTotals[category] = (baselineCategoryTotals[category] ?? 0) + amount
      if (merchantKey) {
        if (!baselineMerchantTotals[merchantKey]) {
          baselineMerchantTotals[merchantKey] = { label: merchantRaw, amount: 0 }
        }
        baselineMerchantTotals[merchantKey].amount += amount
      }
    }
  }

  const baselineDivisor = activeBaselineMonths.size
  if (baselineDivisor === 0) {
    return {
      currency: 'IDR',
      month_year: monthYear,
      baseline_months: baselineMonths,
      baseline_months_with_data: 0,
      target_month_total_expense: round2(targetTotal),
      baseline_avg_monthly_expense: null,
      top_3_categories: [],
      top_3_merchants: [],
      note: 'Belum ada data pengeluaran pada 3 bulan sebelumnya untuk membentuk rata-rata pembanding.',
    }
  }

  const top3Categories = Object.entries(targetCategoryTotals)
    .map(([category, monthAmount]) => {
      const baselineSum = baselineCategoryTotals[category] ?? 0
      const rollingAvg = baselineSum / baselineDivisor
      if (rollingAvg <= 0 || monthAmount <= rollingAvg) return null
      return {
        category,
        month_amount: round2(monthAmount),
        rolling_avg: round2(rollingAvg),
        excess_amount: round2(monthAmount - rollingAvg),
        ratio_vs_average: round2(monthAmount / rollingAvg),
      }
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => b.ratio_vs_average - a.ratio_vs_average || b.excess_amount - a.excess_amount)
    .slice(0, 3)

  const top3Merchants = Object.entries(targetMerchantTotals)
    .map(([key, targetEntry]) => {
      const baselineSum = baselineMerchantTotals[key]?.amount ?? 0
      const rollingAvg = baselineSum / baselineDivisor
      if (rollingAvg <= 0 || targetEntry.amount <= rollingAvg) return null
      return {
        merchant: targetEntry.label,
        month_amount: round2(targetEntry.amount),
        rolling_avg: round2(rollingAvg),
        excess_amount: round2(targetEntry.amount - rollingAvg),
        ratio_vs_average: round2(targetEntry.amount / rollingAvg),
      }
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => b.ratio_vs_average - a.ratio_vs_average || b.excess_amount - a.excess_amount)
    .slice(0, 3)

  return {
    currency: 'IDR',
    month_year: monthYear,
    baseline_months: baselineMonths,
    baseline_months_with_data: baselineDivisor,
    target_month_total_expense: round2(targetTotal),
    baseline_avg_monthly_expense: round2(baselineTotal / baselineDivisor),
    top_3_categories: top3Categories,
    top_3_merchants: top3Merchants,
  }
}

export async function executeAdvisorTool(
  sb: SupabaseClient,
  userId: string,
  name: string,
  args: Record<string, unknown>
): Promise<Record<string, unknown>> {
  if (!userId) {
    return {
      currency: 'IDR',
      error: 'Pengguna belum terautentikasi.',
    }
  }

  try {
    switch (name) {
      case 'query_transactions':
        return await runQueryTransactions(sb, userId, args)
      case 'compare_months':
        return await runCompareMonths(sb, userId, args)
      case 'get_goals_and_assets':
        return await runGetGoalsAndAssets(sb, userId)
      case 'get_spending_anomalies':
        return await runGetSpendingAnomalies(sb, userId, args)
      default:
        return {
          currency: 'IDR',
          error: `Tool tidak dikenal: ${name}`,
        }
    }
  } catch (err) {
    console.warn(`[advisorTools] Tool "${name}" error:`, err)
    return {
      currency: 'IDR',
      error: `Gagal menjalankan tool ${name}.`,
    }
  }
}

export function formatToolResultsBlock(records: ToolExecutionRecord[]): string {
  const payload = records.map((rec, index) => ({
    call_index: index + 1,
    tool: rec.name,
    args: rec.args,
    result: rec.result,
  }))
  let serialized = JSON.stringify(payload)
  if (serialized.length > MAX_TOOL_BLOCK_CHARS) {
    serialized = `${serialized.slice(0, MAX_TOOL_BLOCK_CHARS)}... [truncated]`
  }
  return `\n\nHASIL TOOL (DATA NYATA — semua nominal dalam IDR, gunakan data ini secara akurat dan jangan mengarang):\n${serialized}`
}

export function parseAdvisorResponse(rawText: string | undefined | null): ParsedAdvisorPayload | null {
  const trimmed = (rawText ?? '').trim()
  if (!trimmed) return null

  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()

  try {
    const parsed = JSON.parse(unfenced)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const obj = parsed as Record<string, unknown>
      if (obj.type === 'TRANSACTION' || obj.type === 'TEXT') {
        return {
          ...obj,
          type: obj.type,
          content:
            typeof obj.content === 'string' && obj.content.trim()
              ? obj.content
              : trimmed,
        }
      }
    }
  } catch {
    // Model returned plain text (e.g. Stage 1 answered directly without JSON wrapper)
  }

  return {
    type: 'TEXT',
    content: trimmed,
  }
}
