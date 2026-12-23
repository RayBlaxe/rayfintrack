/**
 * Period maths and aggregations behind the Insights page. Pure functions over
 * transactions and YYYY-MM-DD strings, so results never depend on the browser's
 * time zone.
 */

import type { Transaction } from '@/types'
import { resolveExpenseBucket, type CategoryBucket, type ExpenseBucket } from '@/lib/categoryBuckets'
import { compute503020, getEffectiveBaseline, type Budget503020Result } from '@/lib/financialEngine'
import { excludeBalanceAdjustments } from '@/lib/constants'
import { formatDateRange, formatDayLabel, formatPercent, formatRupiah } from '@/lib/formatters'

// ── Dates ────────────────────────────────────────────────────────────────────

/** Inclusive YYYY-MM-DD range. */
export interface DateRange {
  start: string
  end: string
}

const MS_PER_DAY = 24 * 60 * 60 * 1000

function toUtcMs(date: string): number {
  return Date.parse(`${date}T00:00:00Z`)
}

function addDays(date: string, days: number): string {
  return new Date(toUtcMs(date) + days * MS_PER_DAY).toISOString().slice(0, 10)
}

/** Days in an inclusive range; 0 when it ends before it starts. */
function countDays(start: string, end: string): number {
  return Math.max(Math.round((toUtcMs(end) - toUtcMs(start)) / MS_PER_DAY) + 1, 0)
}

function shiftMonth(month: string, delta: number): string {
  const [year, index] = month.split('-').map(Number)
  return new Date(Date.UTC(year, index - 1 + delta, 1)).toISOString().slice(0, 7)
}

function lastDayOfMonth(month: string): string {
  return addDays(`${shiftMonth(month, 1)}-01`, -1)
}

/** Monday = 0 … Sunday = 6. */
function weekdayIndex(date: string): number {
  return (new Date(toUtcMs(date)).getUTCDay() + 6) % 7
}

function isWithin(date: string, range: DateRange): boolean {
  return date >= range.start && date <= range.end
}

// ── Period ───────────────────────────────────────────────────────────────────

export type PeriodKey = 'this-month' | 'last-month' | '3-months' | '6-months'

export const PERIOD_OPTIONS: { key: PeriodKey; label: string }[] = [
  { key: 'this-month', label: 'Bulan ini' },
  { key: 'last-month', label: 'Bulan lalu' },
  { key: '3-months', label: '3 bulan' },
  { key: '6-months', label: '6 bulan' },
]

const PERIOD_MONTHS: Record<PeriodKey, number> = {
  'this-month': 1,
  'last-month': 1,
  '3-months': 3,
  '6-months': 6,
}

export interface InsightPeriod {
  /** Whole calendar months, so totals match Dashboard and Transaksi. */
  range: DateRange
  /** YYYY-MM keys in the range, oldest first. */
  months: string[]
  /** Last day of the range that has already started; daily averages stop here. */
  asOf: string
  /** The same number of months before it, cut at the same day while the period is still running. */
  previous: DateRange
}

export function resolvePeriod(key: PeriodKey, today: string): InsightPeriod {
  const currentMonth = today.slice(0, 7)
  const count = PERIOD_MONTHS[key]
  const endMonth = key === 'last-month' ? shiftMonth(currentMonth, -1) : currentMonth
  const end = lastDayOfMonth(endMonth)
  const running = today < end

  const previousEndMonth = shiftMonth(endMonth, -count)
  const previousMonthEnd = lastDayOfMonth(previousEndMonth)
  const sameDay = `${previousEndMonth}-${today.slice(8)}`

  return {
    range: { start: `${shiftMonth(endMonth, 1 - count)}-01`, end },
    months: Array.from({ length: count }, (_, i) => shiftMonth(endMonth, i + 1 - count)),
    asOf: running ? today : end,
    previous: {
      start: `${shiftMonth(previousEndMonth, 1 - count)}-01`,
      // Feb has no 31st: fall back to the month's last day.
      end: running && sameDay < previousMonthEnd ? sameDay : previousMonthEnd,
    },
  }
}

/**
 * The two windows the page loads: the last 6 months cover every period and the
 * comparison for all but "6 bulan", which also needs the 6 months before.
 */
export function resolveLoadRanges(today: string): { recent: DateRange; older: DateRange; recentMonths: string[] } {
  const { range, months } = resolvePeriod('6-months', today)
  return {
    recent: range,
    older: { start: `${shiftMonth(months[0], -6)}-01`, end: addDays(range.start, -1) },
    recentMonths: months,
  }
}

// ── Totals ───────────────────────────────────────────────────────────────────

export interface PeriodTotals {
  income: number
  expense: number
  net: number
  /** (income − expense) ÷ income, as a percentage. null without income. */
  savingsRate: number | null
}

export interface Delta {
  amount: number
  /** null when the previous value isn't positive, where a percentage means nothing. */
  pct: number | null
}

export function computeDelta(current: number, previous: number): Delta {
  const amount = current - previous
  return { amount, pct: previous > 0 ? (amount / previous) * 100 : null }
}

function sumAmounts(transactions: Transaction[]): number {
  return transactions.reduce((sum, t) => sum + (Number(t.amount) || 0), 0)
}

function computeTotals(transactions: Transaction[]): PeriodTotals {
  const income = sumAmounts(transactions.filter((t) => t.flow_type === 'INCOME'))
  const expense = sumAmounts(transactions.filter((t) => t.flow_type === 'EXPENSE'))
  const net = income - expense
  return { income, expense, net, savingsRate: income > 0 ? (net / income) * 100 : null }
}

export interface CashflowMonth {
  month: string
  label: string
  income: number
  expense: number
}

export function computeMonthlyCashflow(transactions: Transaction[], months: string[]): CashflowMonth[] {
  const counted = excludeBalanceAdjustments(transactions)
  return months.map((month) => {
    const { income, expense } = computeTotals(counted.filter((t) => t.transaction_date.startsWith(month)))
    const label = new Date(toUtcMs(`${month}-01`)).toLocaleDateString('id-ID', { month: 'short', timeZone: 'UTC' })
    return { month, label, income, expense }
  })
}

// ── Grouping ─────────────────────────────────────────────────────────────────

export interface SpendGroup {
  id: string
  label: string
  amount: number
  /** Percentage of all spending in the period. */
  share: number
  transactions: Transaction[]
}

/** Expenses grouped by `idOf`, largest first. The label comes from the group's first row. */
export function groupSpending(
  expenses: Transaction[],
  idOf: (t: Transaction) => string,
  labelOf: (t: Transaction) => string = idOf
): SpendGroup[] {
  const groups = new Map<string, Transaction[]>()
  for (const t of expenses) {
    const id = idOf(t)
    const rows = groups.get(id)
    if (rows) rows.push(t)
    else groups.set(id, [t])
  }
  const total = sumAmounts(expenses)
  return Array.from(groups, ([id, transactions]) => {
    const amount = sumAmounts(transactions)
    return { id, label: labelOf(transactions[0]), amount, share: total > 0 ? (amount / total) * 100 : 0, transactions }
  }).sort((a, b) => b.amount - a.amount)
}

/** Who was paid: the merchant, or the description when no merchant was recorded. */
export function merchantLabel(t: Transaction): string {
  return t.merchant_name?.trim() || t.description?.trim() || t.category
}

/** "INDOMARET " and "Indomaret" are the same merchant. */
export function merchantId(t: Transaction): string {
  return merchantLabel(t).toLowerCase().replace(/\s+/g, ' ')
}

export function largestFirst(transactions: Transaction[]): Transaction[] {
  return [...transactions].sort((a, b) => b.amount - a.amount)
}

// ── Donut slices ─────────────────────────────────────────────────────────────

const NAMED_SLICES = 6
const REST_CATEGORY = 'Lainnya'
const REST_ID = '__rest__'

export interface CategorySlice extends SpendGroup {
  /** Position of the slice's color in the chart palette. */
  slot: number
  color: string
  /** null when there is nothing to compare with. */
  previousAmount: number | null
  /** Categories folded into "Lainnya"; empty for a single category. */
  members: SpendGroup[]
}

/**
 * The 6 largest categories plus "Lainnya". The real category named "Lainnya"
 * goes into that group too, so the name never shows up twice.
 *
 * Colors follow the category, not its rank in this period: `reference` (spending
 * over the whole loaded window) decides who owns which color, so switching
 * periods doesn't repaint the chart.
 */
export function buildCategorySlices(
  categories: SpendGroup[],
  previousCategories: SpendGroup[] | null,
  reference: SpendGroup[]
): CategorySlice[] {
  const isRest = (group: SpendGroup) => group.id === REST_CATEGORY
  const ranked = [...categories.filter((c) => !isRest(c)), ...categories.filter(isRest)]
  const named = ranked.slice(0, NAMED_SLICES)
  const rest = ranked.slice(NAMED_SLICES)

  const owners = reference.filter((c) => !isRest(c)).slice(0, NAMED_SLICES).map((c) => c.id)
  const freeSlots = Array.from({ length: NAMED_SLICES }, (_, slot) => slot).filter(
    (slot) => !named.some((c) => c.id === owners[slot])
  )
  const previousOf = (id: string) =>
    previousCategories ? previousCategories.find((c) => c.id === id)?.amount ?? 0 : null

  const slices: CategorySlice[] = named.map((group) => {
    const owned = owners.indexOf(group.id)
    const slot = owned >= 0 ? owned : (freeSlots.shift() as number)
    return { ...group, slot, color: `var(--chart-${slot + 1})`, previousAmount: previousOf(group.id), members: [] }
  })
  slices.sort((a, b) => b.amount - a.amount)

  const restStyle = { slot: NAMED_SLICES, color: 'var(--chart-other)' }
  if (rest.length === 1) {
    slices.push({ ...rest[0], ...restStyle, previousAmount: previousOf(rest[0].id), members: [] })
  } else if (rest.length > 1) {
    const namedIds = new Set(named.map((c) => c.id))
    slices.push({
      ...restStyle,
      id: REST_ID,
      label: REST_CATEGORY,
      amount: rest.reduce((sum, c) => sum + c.amount, 0),
      share: rest.reduce((sum, c) => sum + c.share, 0),
      transactions: rest.flatMap((c) => c.transactions),
      // Everything outside the named slices, including categories unused this period.
      previousAmount: previousCategories
        ? previousCategories.filter((c) => !namedIds.has(c.id)).reduce((sum, c) => sum + c.amount, 0)
        : null,
      members: [...rest].sort((a, b) => b.amount - a.amount),
    })
  }
  return slices
}

// ── Period analysis ──────────────────────────────────────────────────────────

/** Below this many expenses, patterns say more about gaps in the records than about habits. */
export const MIN_EXPENSES = 5

export const SMALL_EXPENSE_LIMIT = 50_000

/** Days of records needed before a weekday pattern means anything. */
export const MIN_PATTERN_DAYS = 14

/** Records may start this many days into the previous period before the comparison is flagged. */
const COMPARISON_GRACE_DAYS = 7

const WEEKDAY_NAMES = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']

export interface WeekdayStat {
  name: string
  short: string
  /** How many of this weekday have passed. */
  days: number
  average: number
}

export interface DailyPattern {
  /** First counted day: start of the period, or of the records when those began later. */
  from: string
  /** Days from `from` until today or the end of the period. */
  days: number
  /** Days with at least one transaction. */
  recordedDays: number
  average: number
  weekdays: WeekdayStat[]
  peak: WeekdayStat | null
  /** null until such a day has passed. */
  workdayAverage: number | null
  weekendAverage: number | null
}

/** Whether the previous period's rows are in. `ready` can still mean nothing was recorded then. */
export type ComparisonState = 'pending' | 'failed' | 'ready'

export interface PreviousPeriod {
  totals: PeriodTotals
  categories: SpendGroup[]
  /** First recorded day when records only began partway through, making the comparison lopsided. */
  recordsStart: string | null
}

export interface PeriodAnalysis {
  period: InsightPeriod
  totals: PeriodTotals
  expenses: Transaction[]
  categories: SpendGroup[]
  /** null when nothing was recorded then, or while it isn't loaded (see ComparisonState). */
  previous: PreviousPeriod | null
  daily: DailyPattern
  largest: Transaction | null
  small: { count: number; total: number; share: number }
}

function computeDailyPattern(transactions: Transaction[], from: string, asOf: string): DailyPattern {
  const elapsed = transactions.filter((t) => isWithin(t.transaction_date, { start: from, end: asOf }))
  const expenses = elapsed.filter((t) => t.flow_type === 'EXPENSE')
  const days = countDays(from, asOf)

  const weekdays = WEEKDAY_NAMES.map((name, index) => {
    // Days before the first `index` weekday, then one every 7 days.
    const offset = (index - weekdayIndex(from) + 7) % 7
    const occurrences = Math.max(Math.ceil((days - offset) / 7), 0)
    const total = sumAmounts(expenses.filter((t) => weekdayIndex(t.transaction_date) === index))
    return { name, short: name.slice(0, 3), days: occurrences, average: occurrences > 0 ? total / occurrences : 0 }
  })

  const averageOver = (stats: WeekdayStat[]) => {
    const count = stats.reduce((sum, d) => sum + d.days, 0)
    return count > 0 ? stats.reduce((sum, d) => sum + d.average * d.days, 0) / count : null
  }
  const peak = weekdays.reduce((max, d) => (d.average > max.average ? d : max))

  return {
    from,
    days,
    recordedDays: new Set(elapsed.map((t) => t.transaction_date)).size,
    average: averageOver(weekdays) ?? 0,
    weekdays,
    peak: peak.average > 0 ? peak : null,
    workdayAverage: averageOver(weekdays.slice(0, 5)),
    weekendAverage: averageOver(weekdays.slice(5)),
  }
}

/**
 * Everything the page shows for one period. `transactions` is the whole loaded
 * window; set `comparisonLoaded` to false while the previous period is missing from it.
 */
export function analyzePeriod(
  transactions: Transaction[],
  period: InsightPeriod,
  comparisonLoaded: boolean
): PeriodAnalysis {
  // Balance adjustments are dropped here, so nothing derived from the result sees them.
  const counted = excludeBalanceAdjustments(transactions)
  const current = counted.filter((t) => isWithin(t.transaction_date, period.range))
  const before = comparisonLoaded ? counted.filter((t) => isWithin(t.transaction_date, period.previous)) : []
  const expenses = current.filter((t) => t.flow_type === 'EXPENSE')
  const totals = computeTotals(current)

  const firstRecord = counted.reduce<string | null>(
    (first, t) => (first === null || t.transaction_date < first ? t.transaction_date : first),
    null
  )
  const from = firstRecord && firstRecord > period.range.start ? firstRecord : period.range.start
  const small = expenses.filter((t) => t.amount < SMALL_EXPENSE_LIMIT)
  const smallTotal = sumAmounts(small)
  const startsLate = firstRecord !== null && firstRecord > addDays(period.previous.start, COMPARISON_GRACE_DAYS)

  return {
    period,
    totals,
    expenses,
    categories: groupSpending(expenses, (t) => t.category),
    previous:
      before.length > 0
        ? {
            totals: computeTotals(before),
            categories: groupSpending(before.filter((t) => t.flow_type === 'EXPENSE'), (t) => t.category),
            recordsStart: startsLate ? firstRecord : null,
          }
        : null,
    daily: computeDailyPattern(current, from, period.asOf),
    largest: largestFirst(expenses)[0] ?? null,
    small: {
      count: small.length,
      total: smallTotal,
      share: totals.expense > 0 ? (smallTotal / totals.expense) * 100 : 0,
    },
  }
}

export interface CategoryChange {
  category: string
  amount: number
  delta: Delta
}

/** Change per category vs the previous period, largest increase first. */
function computeCategoryChanges({ categories, previous }: PeriodAnalysis): CategoryChange[] {
  if (!previous) return []
  const ids = new Set([...categories, ...previous.categories].map((c) => c.id))
  const amountIn = (groups: SpendGroup[], id: string) => groups.find((c) => c.id === id)?.amount ?? 0
  return Array.from(ids, (id) => {
    const amount = amountIn(categories, id)
    return { category: id, amount, delta: computeDelta(amount, amountIn(previous.categories, id)) }
  }).sort((a, b) => b.delta.amount - a.delta.amount)
}

export function findRisingCategories(analysis: PeriodAnalysis, limit = 3): CategoryChange[] {
  return computeCategoryChanges(analysis)
    .filter((c) => c.delta.amount > 0)
    .slice(0, limit)
}

// ── 50/30/20 ─────────────────────────────────────────────────────────────────

export interface BucketItem {
  label: string
  amount: number
}

export interface PeriodAllocation {
  /** compute503020 over the whole period, against `months` × the monthly baseline. */
  result: Budget503020Result
  months: number
  monthlyBaseline: number
  monthlyBudget: number
  /** Largest categories per bucket. Savings also lists the income surplus counted in it. */
  topItems: Record<ExpenseBucket, BucketItem[]>
}

/**
 * The dashboard's 50/30/20 for any period. For one month it is the same
 * calculation; longer periods scale the monthly baseline by the months that have
 * records, so months from before the user started don't make spending look low.
 */
export function computePeriodAllocation(
  { period, totals, categories, daily }: PeriodAnalysis,
  bucketMap: Map<string, CategoryBucket>,
  budgetByMonth: Record<string, number>,
  customBaseline?: number
): PeriodAllocation {
  const recorded = period.months.filter((month) => month >= daily.from.slice(0, 7))
  const countedMonths = recorded.length > 0 ? recorded : period.months
  const months = countedMonths.length

  const budgets = countedMonths.map((month) => budgetByMonth[month] ?? 0).filter((total) => total > 0)
  const monthlyBudget =
    budgets.length > 0 ? Math.round(budgets.reduce((sum, total) => sum + total, 0) / budgets.length) : 0
  const { baseline, source } = getEffectiveBaseline(monthlyBudget, totals.income / months, customBaseline)
  const monthlyBaseline = Math.round(baseline)

  const inBucket = (bucket: ExpenseBucket) =>
    categories.filter((c) => resolveExpenseBucket(c.id, bucketMap) === bucket)
  const spentIn = (bucket: ExpenseBucket) => inBucket(bucket).reduce((sum, c) => sum + c.amount, 0)
  const topOf = (bucket: ExpenseBucket): BucketItem[] =>
    inBucket(bucket).slice(0, 2).map(({ label, amount }) => ({ label, amount }))

  const savingsSpent = spentIn('savings')
  const start = `${countedMonths[0]}-01`
  const result = compute503020(
    spentIn('needs'),
    spentIn('wants'),
    monthlyBudget * months,
    totals.income,
    countDays(start, period.asOf),
    countDays(start, period.range.end),
    monthlyBaseline * months,
    savingsSpent
  )
  const surplus = result.savingsAmount - savingsSpent

  return {
    // The baseline is passed in ready-made, so restore where it really came from.
    result: { ...result, baselineSource: source },
    months,
    monthlyBaseline,
    monthlyBudget,
    topItems: {
      needs: topOf('needs'),
      wants: topOf('wants'),
      savings: [...topOf('savings'), ...(surplus > 0 ? [{ label: 'Sisa pemasukan', amount: surplus }] : [])],
    },
  }
}

// ── Learnings ────────────────────────────────────────────────────────────────

export type LearningId =
  | 'change'
  | 'top-category'
  | 'bucket'
  | 'weekday'
  | 'small'
  | 'savings'
  | 'largest'
  | 'daily'

export interface Learning {
  id: LearningId
  headline: string
  detail: string
}

const MIN_LEARNINGS = 3
const WANTS_TARGET_PCT = 30

function describeChange(analysis: PeriodAnalysis): Learning | null {
  const { previous, totals, period } = analysis
  // A half-recorded previous period would report growth that never happened.
  if (!previous || previous.recordsStart || previous.totals.expense <= 0) return null

  const { amount, pct } = computeDelta(totals.expense, previous.totals.expense)
  const previousLabel = formatDateRange(period.previous.start, period.previous.end)
  if (pct === null) return null
  if (Math.abs(pct) < 1) {
    return {
      id: 'change',
      headline: 'Pengeluaranmu hampir sama dengan periode sebelumnya',
      detail: `Selisihnya ${formatRupiah(Math.abs(amount))} dibanding ${previousLabel}.`,
    }
  }

  const up = amount > 0
  const changes = computeCategoryChanges(analysis)
  const driver = up ? changes[0] : changes[changes.length - 1]
  return {
    id: 'change',
    headline: `Pengeluaranmu ${up ? 'naik' : 'turun'} ${formatPercent(Math.abs(pct))} dari periode sebelumnya`,
    detail:
      `${formatRupiah(Math.abs(amount))} ${up ? 'lebih banyak' : 'lebih sedikit'} dibanding ${previousLabel}. ` +
      `Pendorong terbesarnya ${driver.category}, ${up ? 'naik' : 'turun'} ${formatRupiah(Math.abs(driver.delta.amount))}.`,
  }
}

function describeTopCategory({ categories }: PeriodAnalysis): Learning | null {
  const top = categories[0]
  if (!top) return null
  const count = top.transactions.length
  return {
    id: 'top-category',
    headline: `${top.label} mengambil porsi terbesar, ${formatPercent(top.share)} dari pengeluaran`,
    detail: `${formatRupiah(top.amount)} dari ${count} transaksi, rata-rata ${formatRupiah(top.amount / count)} per transaksi.`,
  }
}

function describeWants(allocation: PeriodAllocation | null): Learning | null {
  // The default baseline is a placeholder, not something to measure against.
  if (!allocation || allocation.result.baselineSource === 'DEFAULT') return null
  const { wantsAmount, wantsTarget, wantsPctOfBaseline } = allocation.result
  const gap = wantsAmount - wantsTarget
  return {
    id: 'bucket',
    headline: `Pos Keinginan memakai ${formatPercent(wantsPctOfBaseline)} dari acuanmu, targetnya ${WANTS_TARGET_PCT}%`,
    detail:
      gap > 0
        ? `Terpakai ${formatRupiah(wantsAmount)}, lebih ${formatRupiah(gap)} dari target ${formatRupiah(wantsTarget)}.`
        : `Terpakai ${formatRupiah(wantsAmount)}, masih ada ruang ${formatRupiah(-gap)} sampai target.`,
  }
}

function describeWeekday({ daily }: PeriodAnalysis): Learning | null {
  if (!daily.peak || daily.days < MIN_PATTERN_DAYS) return null
  return {
    id: 'weekday',
    headline: `${daily.peak.name} adalah hari dengan pengeluaran tertinggi`,
    detail: `Rata-rata ${formatRupiah(daily.peak.average)} setiap ${daily.peak.name}, sedangkan rata-rata semua hari ${formatRupiah(daily.average)}.`,
  }
}

function describeSmallExpenses({ small }: PeriodAnalysis): Learning | null {
  if (small.count < 3) return null
  return {
    id: 'small',
    headline: `${small.count} pengeluaran kecil terkumpul jadi ${formatRupiah(small.total)}`,
    detail: `Masing-masing di bawah ${formatRupiah(SMALL_EXPENSE_LIMIT)}, totalnya ${formatPercent(small.share)} dari pengeluaranmu.`,
  }
}

function describeSavings({ totals }: PeriodAnalysis): Learning | null {
  if (totals.savingsRate === null) return null
  if (totals.net < 0) {
    return {
      id: 'savings',
      headline: `Pengeluaran melebihi pemasukan sebesar ${formatRupiah(-totals.net)}`,
      detail: `Pemasukan tercatat ${formatRupiah(totals.income)}, pengeluaran ${formatRupiah(totals.expense)}.`,
    }
  }
  return {
    id: 'savings',
    headline: `Kamu menyisakan ${formatPercent(totals.savingsRate)} dari pemasukan`,
    detail: `Dari ${formatRupiah(totals.income)} yang masuk, masih tersisa ${formatRupiah(totals.net)}.`,
  }
}

function describeLargest({ largest, totals }: PeriodAnalysis): Learning | null {
  if (!largest) return null
  return {
    id: 'largest',
    headline: `Satu transaksi terbesar setara ${formatPercent((largest.amount / totals.expense) * 100)} dari pengeluaran`,
    detail: `${merchantLabel(largest)}, ${formatRupiah(largest.amount)} (${formatDayLabel(largest.transaction_date)}).`,
  }
}

function describeDaily({ daily }: PeriodAnalysis): Learning | null {
  if (daily.average <= 0) return null
  return {
    id: 'daily',
    headline: `Pengeluaranmu rata-rata ${formatRupiah(daily.average)} per hari`,
    detail: `Dihitung dari ${daily.days} hari, ${daily.recordedDays} di antaranya punya catatan.`,
  }
}

/** 3–6 facts worth knowing about the period. Each one is left out when the data can't support it. */
export function buildLearnings(analysis: PeriodAnalysis, allocation: PeriodAllocation | null): Learning[] {
  const isLearning = (item: Learning | null): item is Learning => item !== null
  const learnings = [
    describeChange(analysis),
    describeTopCategory(analysis),
    describeWants(allocation),
    describeWeekday(analysis),
    describeSmallExpenses(analysis),
    describeSavings(analysis),
  ].filter(isLearning)

  // Young records can leave too little to say; top up with facts that always hold.
  const missing = Math.max(MIN_LEARNINGS - learnings.length, 0)
  return [...learnings, ...[describeLargest(analysis), describeDaily(analysis)].filter(isLearning).slice(0, missing)]
}
