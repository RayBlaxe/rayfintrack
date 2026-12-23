import { getSupabaseClient } from '@/lib/supabase/client'
import {
  Account,
  Budget,
  Transaction,
  Goal,
  Asset,
  AssetType,
  DailyExpenseMap,
  TransactionDraft,
  BillCycle,
  BillPayment,
  BillStatus,
  BillType,
  RecurringBill,
} from '@/types'
import { getStartOfMonth, getEndOfMonth } from '@/lib/formatters'
import {
  BALANCE_ADJUSTMENT_CATEGORY,
  BALANCE_ADJUSTMENT_MARKER,
  billDefaultTransactionCategory,
  isBalanceAdjustment,
  TRANSFER_CATEGORIES,
} from '@/lib/constants'
import { isCardBillType, resolveBillCardAccount } from '@/lib/bankThemes'
import {
  isMissingUserSettingsTableError,
  type UserSettingsPatch,
  type UserSettingsRow,
} from '@/lib/userSettings'
import { addMonths, addQuarters, addWeeks, addYears, format, parseISO } from 'date-fns'

/**
 * Read the signed-in user's cloud settings. Returns `available: false` (never
 * throws) when the migration has not been applied or the network is down so
 * callers can continue with the localStorage fallback.
 */
export async function fetchUserSettings(
  userId: string
): Promise<{ data: UserSettingsRow | null; available: boolean }> {
  try {
    const sb = getSupabaseClient()
    const { data, error } = await sb
      .from('user_settings')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle()

    if (error) {
      if (!isMissingUserSettingsTableError(error)) {
        console.warn('Failed to load user settings:', error.message)
      }
      return { data: null, available: false }
    }

    return { data: (data as UserSettingsRow | null) ?? null, available: true }
  } catch (error) {
    console.warn('Failed to load user settings:', error)
    return { data: null, available: false }
  }
}

/**
 * Upsert a partial patch into public.user_settings without clobbering the
 * other columns: update-first, insert only when no row exists yet.
 * Returns false (never throws) when the table/network is unavailable.
 */
export async function upsertUserSettings(
  userId: string,
  patch: UserSettingsPatch
): Promise<boolean> {
  const sb = getSupabaseClient()

  const cleanPatch: Record<string, unknown> = {}
  if (patch.custom_baseline !== undefined) cleanPatch.custom_baseline = patch.custom_baseline
  if (patch.daily_food_limit !== undefined) cleanPatch.daily_food_limit = patch.daily_food_limit
  if (patch.last_used_account !== undefined) cleanPatch.last_used_account = patch.last_used_account
  if (Object.keys(cleanPatch).length === 0) return true

  const now = new Date().toISOString()
  const updatePayload = { ...cleanPatch, updated_at: now }

  try {
    const { data: updatedRows, error: updateError } = await sb
      .from('user_settings')
      .update(updatePayload)
      .eq('user_id', userId)
      .select('user_id')

    if (updateError) {
      if (!isMissingUserSettingsTableError(updateError)) {
        console.warn('Failed to update user settings:', updateError.message)
      }
      return false
    }

    if (Array.isArray(updatedRows) && updatedRows.length > 0) {
      return true
    }

    // No row yet for this user — insert one full row with safe defaults.
    const insertPayload: UserSettingsRow = {
      user_id: userId,
      custom_baseline: null,
      daily_food_limit: null,
      last_used_account: null,
      ...cleanPatch,
      updated_at: now,
    }
    const { error: insertError } = await sb.from('user_settings').insert(insertPayload)
    if (!insertError) return true

    // Another device inserted concurrently — retry the UPDATE once.
    if (insertError.code === '23505') {
      const { error: retryError } = await sb
        .from('user_settings')
        .update(updatePayload)
        .eq('user_id', userId)
      if (!retryError) return true
      console.warn('Failed to update user settings after insert conflict:', retryError.message)
      return false
    }

    if (!isMissingUserSettingsTableError(insertError)) {
      console.warn('Failed to insert user settings:', insertError.message)
    }
    return false
  } catch (error) {
    console.warn('Failed to save user settings:', error)
    return false
  }
}

export async function fetchAccounts(): Promise<Account[]> {
  const sb = getSupabaseClient()
  const { data, error } = await sb.from('accounts').select('*').order('account_name')
  if (error) throw error
  return data ?? []
}

export async function fetchBudgets(monthYear: string): Promise<Budget[]> {
  const sb = getSupabaseClient()
  const { data, error } = await sb
    .from('budgets').select('*').eq('month_year', monthYear).order('category')
  if (error) throw error
  return data ?? []
}

/** Sum of category budgets per month (YYYY-MM). Months without a budget are left out. */
export async function fetchBudgetTotalsByMonth(months: string[]): Promise<Record<string, number>> {
  const sb = getSupabaseClient()
  const { data, error } = await sb
    .from('budgets').select('month_year, limit_amount').in('month_year', months)
  if (error) throw error
  const totals: Record<string, number> = {}
  for (const row of data ?? []) {
    totals[row.month_year] = (totals[row.month_year] ?? 0) + (Number(row.limit_amount) || 0)
  }
  return totals
}

export async function insertBudget(budget: {
  month_year: string
  category: string
  limit_amount: number
}): Promise<Budget> {
  const sb = getSupabaseClient()
  const { data: { session } } = await sb.auth.getSession()
  const payload: any = {
    ...budget,
  }
  if (session?.user?.id) {
    payload.user_id = session.user.id
  }
  const { data, error } = await sb
    .from('budgets')
    .insert(payload)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function updateBudget(
  id: string,
  limit_amount: number
): Promise<Budget> {
  const sb = getSupabaseClient()
  const { data, error } = await sb
    .from('budgets')
    .update({ limit_amount })
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function deleteBudget(id: string): Promise<void> {
  const sb = getSupabaseClient()
  const { error } = await sb.from('budgets').delete().eq('id', id)
  if (error) throw error
}

export async function fetchTransactions(
  startDate: string,
  endDate: string,
  options?: { category?: string; flowType?: string; limit?: number; offset?: number }
): Promise<Transaction[]> {
  const sb = getSupabaseClient()
  // PostgREST caps a single response at 1000 rows. Anything above that is
  // paged here so monthly totals are never silently truncated.
  const PAGE_SIZE = 1000
  const target = Math.max(options?.limit ?? 10000, 1)

  const buildQuery = () => {
    let q = sb
      .from('transactions').select('*')
      .gte('transaction_date', startDate)
      .lte('transaction_date', endDate)
      .order('transaction_date', { ascending: false })
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
    if (options?.category)  q = q.eq('category', options.category)
    if (options?.flowType)  q = q.eq('flow_type', options.flowType)
    return q
  }

  if (target <= PAGE_SIZE) {
    const offset = options?.offset ?? 0
    const { data, error } = await buildQuery().range(offset, offset + target - 1)
    if (error) throw error
    return data ?? []
  }

  const rows: Transaction[] = []
  for (let from = 0; from < target; from += PAGE_SIZE) {
    const size = Math.min(PAGE_SIZE, target - from)
    const { data, error } = await buildQuery().range(from, from + size - 1)
    if (error) throw error
    const page = data ?? []
    rows.push(...page)
    if (page.length < size) break
  }
  return rows
}

/**
 * Sums EXPENSE transactions per month (YYYY-MM) within a date range, paging
 * through all rows. Used to compute a historical monthly expense baseline.
 */
export async function fetchExpenseTotalsByMonth(
  startDate: string,
  endDate: string
): Promise<Record<string, number>> {
  const sb = getSupabaseClient()
  const PAGE_SIZE = 1000
  const MAX_ROWS = 20000
  const totals: Record<string, number> = {}

  for (let from = 0; from < MAX_ROWS; from += PAGE_SIZE) {
    const { data, error } = await sb
      .from('transactions')
      .select('amount, transaction_date, category, raw_prompt')
      .eq('flow_type', 'EXPENSE')
      .gte('transaction_date', startDate)
      .lte('transaction_date', endDate)
      .order('transaction_date', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + PAGE_SIZE - 1)
    if (error) throw error
    const rows = data ?? []
    for (const row of rows) {
      if (isBalanceAdjustment(row)) continue
      const key = String(row.transaction_date || '').slice(0, 7)
      if (!key) continue
      totals[key] = (totals[key] ?? 0) + Number(row.amount || 0)
    }
    if (rows.length < PAGE_SIZE) break
  }
  return totals
}

export async function fetchRecentTransactions(limit = 20): Promise<Transaction[]> {
  const sb = getSupabaseClient()
  const { data, error } = await sb
    .from('transactions').select('*')
    .order('transaction_date', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return data ?? []
}

export async function fetchCategorySpending(
  startDate: string,
  endDate: string
): Promise<Record<string, number>> {
  const sb = getSupabaseClient()
  const { data, error } = await sb
    .from('transactions').select('category, amount, raw_prompt')
    .eq('flow_type', 'EXPENSE')
    .gte('transaction_date', startDate)
    .lte('transaction_date', endDate)
  if (error) throw error
  const spending: Record<string, number> = {}
  for (const row of data ?? []) {
    if (isBalanceAdjustment(row)) continue
    spending[row.category] = (spending[row.category] ?? 0) + Number(row.amount)
  }
  return spending
}

export async function fetchDailyExpenses(
  year: number,
  month: number
): Promise<DailyExpenseMap> {
  const sb = getSupabaseClient()
  const startDate = `${year}-${String(month).padStart(2, '0')}-01`
  const lastDay = new Date(year, month, 0).getDate()
  const endDate = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`
  const { data, error } = await sb
    .from('transactions').select('transaction_date, amount, category, raw_prompt')
    .eq('flow_type', 'EXPENSE')
    .gte('transaction_date', startDate)
    .lte('transaction_date', endDate)
  if (error) throw error
  const byDay: DailyExpenseMap = {}
  for (const row of data ?? []) {
    if (isBalanceAdjustment(row)) continue
    byDay[row.transaction_date] = (byDay[row.transaction_date] ?? 0) + Number(row.amount)
  }
  return byDay
}

export async function fetchGoals(): Promise<Goal[]> {
  const sb = getSupabaseClient()
  const { data, error } = await sb
    .from('goals').select('*').order('created_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

export async function fetchAssets(): Promise<Asset[]> {
  const sb = getSupabaseClient()
  const { data, error } = await sb
    .from('assets').select('*').order('asset_type')
  if (error) throw error
  return data ?? []
}

export async function insertClientTransaction(
  draft: TransactionDraft
): Promise<Transaction> {
  const sb = getSupabaseClient()
  let userId = draft.user_id
  if (!userId) {
    const { data: { session } } = await sb.auth.getSession()
    userId = session?.user?.id
  }

  const payload: any = {
    ...draft,
    source_account: draft.source_account || 'OTHER',
    raw_prompt: draft.raw_prompt || '[AI Advisor]',
  }
  if (userId) {
    payload.user_id = userId
  }

  const { data, error } = await sb
    .from('transactions').insert(payload).select().single()
  if (error) throw error

  // NOTE: Balance mutation is handled by the PostgreSQL trigger
  // `trg_sync_account_balance`. Manual RPC calls removed to prevent
  // double-counting when the trigger is active.

  return data
}

export async function updateTransaction(
  id: string,
  updates: Partial<Transaction>
): Promise<Transaction> {
  const sb = getSupabaseClient()
  const { data, error } = await sb
    .from('transactions')
    .update(updates)
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function deleteTransactionWithSnapshot(
  id: string
): Promise<Transaction> {
  const sb = getSupabaseClient()
  // 1. Get snapshot first for potential undo
  const { data: snapshot, error: fetchErr } = await sb
    .from('transactions')
    .select('*')
    .eq('id', id)
    .single()
  if (fetchErr || !snapshot) throw new Error('Transaksi tidak ditemukan')

  // 2. Delete transaction (trigger trg_sync_account_balance will automatically rollback balance in accounts)
  const { error: delErr } = await sb.from('transactions').delete().eq('id', id)
  if (delErr) throw delErr

  return snapshot as Transaction
}

export async function restoreTransaction(
  snapshot: Transaction
): Promise<Transaction> {
  const sb = getSupabaseClient()
  // Re-inserting the snapshot triggers trg_sync_account_balance to apply balance back
  const { data, error } = await sb
    .from('transactions')
    .insert(snapshot)
    .select()
    .single()
  if (error) throw error
  return data as Transaction
}

export async function insertAccount(account: {
  account_name: string
  current_balance?: number
}): Promise<Account> {
  const sb = getSupabaseClient()
  const { data: { session } } = await sb.auth.getSession()
  const payload = {
    account_name: account.account_name.trim().toUpperCase(),
    current_balance: account.current_balance ?? 0,
    user_id: session?.user?.id || undefined,
    updated_at: new Date().toISOString(),
  }
  const { data, error } = await sb.from('accounts').insert(payload).select().single()
  if (error) throw error
  return data as Account
}

/** Rename a wallet. Balances only move through transactions, see reconcileAccountBalance. */
export async function renameAccount(id: string, accountName: string): Promise<Account> {
  const sb = getSupabaseClient()
  const { data, error } = await sb
    .from('accounts')
    .update({ account_name: accountName.trim().toUpperCase(), updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
  if (error) throw error
  if (!data || data.length === 0) throw new Error('Rekening tidak ditemukan')
  return data[0] as Account
}

export async function deleteAccount(id: string): Promise<void> {
  const sb = getSupabaseClient()
  const { error } = await sb.from('accounts').delete().eq('id', id)
  if (error) throw error
}

/** Categories a balance correction is booked under. */
export const RECONCILE_CATEGORY = {
  INCOME: BALANCE_ADJUSTMENT_CATEGORY,
  EXPENSE: BALANCE_ADJUSTMENT_CATEGORY,
} as const

/**
 * Bring a wallet to its real balance by recording the difference as a
 * transaction; trg_sync_account_balance then moves the balance. Refused when the
 * balance is no longer the one the user saw, since the difference would be wrong.
 */
export async function reconcileAccountBalance(
  account: Pick<Account, 'id' | 'current_balance'>,
  newBalance: number
): Promise<void> {
  const sb = getSupabaseClient()
  const { data, error } = await sb
    .from('accounts')
    .select('account_name, current_balance')
    .eq('id', account.id)
    .maybeSingle()
  if (error) throw error
  if (!data) throw new Error('Rekening tidak ditemukan')

  const recorded = Number(data.current_balance) || 0
  if (recorded !== (Number(account.current_balance) || 0)) {
    throw new Error(
      'Saldo rekening ini sudah berubah sejak form dibuka, jadi belum ada yang dicatat. Tutup lalu buka lagi untuk melihat saldo terbaru.'
    )
  }

  const difference = Math.round((newBalance - recorded) * 100) / 100
  if (difference === 0) return

  const flowType = difference > 0 ? 'INCOME' : 'EXPENSE'
  await insertClientTransaction({
    description: 'Penyesuaian saldo',
    amount: Math.abs(difference),
    category: RECONCILE_CATEGORY[flowType],
    source_account: data.account_name,
    flow_type: flowType,
    transaction_date: new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' }),
    merchant_name: null,
    raw_prompt: BALANCE_ADJUSTMENT_MARKER,
  })
}

export async function insertGoal(goal: {
  title: string
  target_amount: number
  current_amount?: number
  deadline?: string
  category?: string
  icon?: string
}): Promise<Goal> {
  const sb = getSupabaseClient()
  const { data, error } = await sb
    .from('goals').insert(goal).select().single()
  if (error) throw error
  return data
}

export async function updateGoalAmount(id: string, current_amount: number): Promise<void> {
  const sb = getSupabaseClient()
  // Mark the goal achieved automatically once savings reach the target.
  const { data: existing, error: fetchError } = await sb
    .from('goals')
    .select('target_amount')
    .eq('id', id)
    .single()
  if (fetchError) throw fetchError
  const target = Number(existing?.target_amount ?? 0)
  const is_achieved = target > 0 && current_amount >= target
  const { error } = await sb
    .from('goals')
    .update({ current_amount, is_achieved, updated_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw error
}

export async function updateGoal(
  id: string,
  patch: {
    title?: string
    target_amount?: number
    current_amount?: number
    deadline?: string | null
    category?: string
    icon?: string
    is_achieved?: boolean
  }
): Promise<void> {
  const sb = getSupabaseClient()
  const { error } = await sb
    .from('goals')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw error
}

export async function deleteGoal(id: string): Promise<void> {
  const sb = getSupabaseClient()
  const { error } = await sb.from('goals').delete().eq('id', id)
  if (error) throw error
}

export async function insertAsset(asset: {
  asset_name: string
  asset_type: AssetType
  value: number
  account_id?: string | null
  notes?: string | null
}): Promise<Asset> {
  const sb = getSupabaseClient()
  const { data, error } = await sb
    .from('assets')
    .insert(asset)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function updateAsset(
  id: string,
  updates: Partial<Asset>
): Promise<Asset> {
  const sb = getSupabaseClient()
  const { data, error } = await sb
    .from('assets')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function deleteAsset(id: string): Promise<void> {
  const sb = getSupabaseClient()
  const { error } = await sb.from('assets').delete().eq('id', id)
  if (error) throw error
}

// ── Langganan & Tagihan (Recurring Bills) ─────────────────────────────────────

export interface InsertRecurringBillInput {
  name: string
  provider: string
  bill_type: BillType
  amount: number
  cycle?: BillCycle
  due_date: string
  reminder_days_before?: number
  autopay?: boolean
  source_account?: string | null
  status?: BillStatus
  notes?: string | null
}

export interface MarkBillPaidOptions {
  paidAt?: Date
  amount?: number
  createTransaction?: boolean
  sourceAccount?: string
  category?: string
  notes?: string
}

export interface MarkBillPaidResult {
  bill: RecurringBill
  payment: BillPayment
}

function computeNextBillDueDate(settledPeriod: string, cycle: BillCycle): string {
  const baseDate = parseISO(settledPeriod)
  switch (cycle) {
    case 'WEEKLY':
      return format(addWeeks(baseDate, 1), 'yyyy-MM-dd')
    case 'MONTHLY':
      return format(addMonths(baseDate, 1), 'yyyy-MM-dd')
    case 'QUARTERLY':
      return format(addQuarters(baseDate, 1), 'yyyy-MM-dd')
    case 'SEMIANNUAL':
      return format(addMonths(baseDate, 6), 'yyyy-MM-dd')
    case 'YEARLY':
      return format(addYears(baseDate, 1), 'yyyy-MM-dd')
    case 'ONE_TIME':
      return format(baseDate, 'yyyy-MM-dd')
  }
}

export async function fetchRecurringBills(): Promise<RecurringBill[]> {
  const sb = getSupabaseClient()
  const { data, error } = await sb
    .from('recurring_bills')
    .select('*')
    .order('due_date', { ascending: true })
    .order('created_at', { ascending: true })
  if (error) throw error
  return (data ?? []) as RecurringBill[]
}

export async function insertRecurringBill(
  input: InsertRecurringBillInput
): Promise<RecurringBill> {
  const sb = getSupabaseClient()
  const { data: { session } } = await sb.auth.getSession()
  const payload: Record<string, unknown> = {
    ...input,
  }
  if ('source_account' in input) {
    payload.source_account = input.source_account || null
  }
  if ('notes' in input) {
    payload.notes = input.notes || null
  }
  if (session?.user?.id) {
    payload.user_id = session.user.id
  }

  const { data, error } = await sb
    .from('recurring_bills')
    .insert(payload)
    .select()
    .single()
  if (error) throw error
  return data as RecurringBill
}

export async function updateRecurringBill(
  id: string,
  patch: Partial<RecurringBill>
): Promise<RecurringBill> {
  const sb = getSupabaseClient()
  const safePatch: Partial<RecurringBill> = { ...patch }
  delete safePatch.id
  delete safePatch.user_id
  delete safePatch.created_at

  const { data, error } = await sb
    .from('recurring_bills')
    .update({ ...safePatch, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data as RecurringBill
}

export async function deleteRecurringBill(id: string): Promise<void> {
  const sb = getSupabaseClient()
  // bill_payments rows cascade via FK; linked transactions are intentionally preserved.
  const { error } = await sb.from('recurring_bills').delete().eq('id', id)
  if (error) throw error
}

export async function fetchBillPayments(billId?: string): Promise<BillPayment[]> {
  const sb = getSupabaseClient()
  let query = sb
    .from('bill_payments')
    .select('*')
    .order('paid_at', { ascending: false })
    .order('created_at', { ascending: false })
  if (billId) {
    query = query.eq('bill_id', billId)
  }
  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as BillPayment[]
}

export async function markBillPaid(
  bill: RecurringBill,
  opts: MarkBillPaidOptions = {}
): Promise<MarkBillPaidResult> {
  const sb = getSupabaseClient()
  const { data: { session } } = await sb.auth.getSession()
  const userId = session?.user?.id

  const paidAt = opts.paidAt ?? new Date()
  const paymentAmount = Number(opts.amount ?? bill.amount)
  if (!Number.isFinite(paymentAmount) || paymentAmount <= 0) {
    throw new Error('Nominal pembayaran harus lebih dari 0')
  }
  const settledPeriod = bill.due_date.slice(0, 10)
  const shouldCreateTransaction = opts.createTransaction ?? true
  const sourceAccount = opts.sourceAccount || bill.source_account || ''

  if (shouldCreateTransaction && !sourceAccount) {
    throw new Error('Rekening sumber tidak valid. Pilih salah satu dompet kamu.')
  }

  // Purchases on a tracked card / pay-later wallet are already EXPENSEs, so
  // paying its bill only moves money onto the card. Anything else stays EXPENSE.
  const cardAccount =
    shouldCreateTransaction && isCardBillType(bill.bill_type)
      ? resolveBillCardAccount(bill, await fetchAccounts())
      : null
  if (cardAccount && cardAccount === sourceAccount) {
    throw new Error('Rekening sumber tidak boleh sama dengan kartu yang dibayar. Pilih dompet lain.')
  }

  let transactionId: string | null = null
  if (shouldCreateTransaction) {
    const tx = await insertClientTransaction({
      flow_type: cardAccount ? 'TRANSFER_INTERNAL' : 'EXPENSE',
      source_account: sourceAccount,
      destination_account: cardAccount,
      category: cardAccount
        ? TRANSFER_CATEGORIES[0]
        : opts.category || billDefaultTransactionCategory(bill.bill_type),
      description: bill.name,
      merchant_name: bill.provider,
      transaction_date: format(paidAt, 'yyyy-MM-dd'),
      amount: paymentAmount,
      raw_prompt: '[Tagihan]',
      user_id: userId,
    })
    transactionId = tx.id
  }

  const paymentPayload: Record<string, unknown> = {
    bill_id: bill.id,
    period: settledPeriod,
    amount: paymentAmount,
    paid_at: paidAt.toISOString(),
    transaction_id: transactionId,
    notes: opts.notes ?? null,
  }
  if (userId) {
    paymentPayload.user_id = userId
  }

  let paymentData: BillPayment
  try {
    const { data, error: paymentError } = await sb
      .from('bill_payments')
      .insert(paymentPayload)
      .select()
      .single()
    if (paymentError) throw paymentError
    paymentData = data as BillPayment
  } catch (paymentError) {
    // Compensate: do not leave an orphaned expense transaction when the
    // payment record could not be written.
    if (transactionId) {
      await sb.from('transactions').delete().eq('id', transactionId).then(() => {}, () => {})
    }
    throw paymentError
  }

  // Advance from settledPeriod so late payments advance step-by-step without skipping periods.
  const nextDueDate = computeNextBillDueDate(settledPeriod, bill.cycle)
  const nextStatus: BillStatus = bill.cycle === 'ONE_TIME' ? 'DONE' : bill.status

  let updatedBillData: RecurringBill
  try {
    const { data, error: billError } = await sb
      .from('recurring_bills')
      .update({
        due_date: nextDueDate,
        status: nextStatus,
        last_paid_at: paidAt.toISOString(),
        last_paid_amount: paymentAmount,
        updated_at: new Date().toISOString(),
      })
      .eq('id', bill.id)
      .select()
      .single()
    if (billError) throw billError
    updatedBillData = data as RecurringBill
  } catch (billError) {
    // Compensate: remove the payment row + its transaction so retrying is safe.
    await sb.from('bill_payments').delete().eq('id', paymentData.id).then(() => {}, () => {})
    if (transactionId) {
      await sb.from('transactions').delete().eq('id', transactionId).then(() => {}, () => {})
    }
    throw billError
  }

  return {
    bill: updatedBillData,
    payment: paymentData,
  }
}
