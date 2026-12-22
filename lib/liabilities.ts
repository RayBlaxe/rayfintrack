/**
 * lib/liabilities.ts
 * Personal Liabilities & Debt Management:
 * - Queries Supabase `personal_liabilities` table first via client with offline localStorage fallback
 * - Tracks personal loans / debts per user account
 * - Repayment via insertClientTransaction (triggers trg_sync_account_balance to deduct source account balance),
 *   rolled back when the debt itself can't be updated
 * - Marks status as PAID with settlement date and transaction link
 */

import { PersonalLiability } from '@/types'
import { insertClientTransaction } from '@/lib/queries'
import { triggerRefresh } from '@/lib/realtimeEvents'
import { getSupabaseClient } from '@/lib/supabase/client'
import { LOCAL_LIABILITIES_KEY, userScopedKey } from '@/lib/userSettings'

async function getSessionUserId(): Promise<string | null> {
  const { data: { session } } = await getSupabaseClient().auth.getSession()
  return session?.user?.id ?? null
}

/** Cached debts of one user on this device. */
export function getPersonalLiabilities(userId: string | null | undefined): PersonalLiability[] {
  if (typeof window === 'undefined' || !userId) return []
  const storageKey = userScopedKey(LOCAL_LIABILITIES_KEY, userId)
  try {
    const raw = localStorage.getItem(storageKey)
    if (!raw) {
      return []
    }
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) {
      // Filter out any legacy hardcoded demo loan
      const cleaned = parsed.filter(item => item.id !== 'liab-josep-100k')
      if (cleaned.length !== parsed.length) {
        localStorage.setItem(storageKey, JSON.stringify(cleaned))
      }
      return cleaned
    }
  } catch (e) {
    console.warn('Failed to load personal liabilities from localStorage:', e)
  }
  return []
}

/** Returns false when the cache could not be written. */
export function savePersonalLiabilities(
  userId: string | null | undefined,
  list: PersonalLiability[]
): boolean {
  if (typeof window === 'undefined' || !userId) return false
  try {
    const cleaned = list.filter(item => item.id !== 'liab-josep-100k')
    localStorage.setItem(userScopedKey(LOCAL_LIABILITIES_KEY, userId), JSON.stringify(cleaned))
    return true
  } catch (e) {
    console.warn('Failed to save personal liabilities to localStorage:', e)
    return false
  }
}

export async function fetchPersonalLiabilities(): Promise<PersonalLiability[]> {
  let userId: string | null = null
  try {
    userId = await getSessionUserId()
    const sb = getSupabaseClient()
    const { data, error } = await sb
      .from('personal_liabilities')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      console.warn('Supabase personal_liabilities error, falling back to localStorage:', error.message)
      return getPersonalLiabilities(userId)
    }

    if (data && Array.isArray(data)) {
      const cleaned = (data as PersonalLiability[]).filter(item => item.id !== 'liab-josep-100k')
      savePersonalLiabilities(userId, cleaned)
      return cleaned
    }
  } catch (err) {
    console.warn('Failed to fetch personal liabilities from Supabase, fallback to localStorage:', err)
  }
  return getPersonalLiabilities(userId)
}

/**
 * Undo a repayment transaction whose debt update did not go through, then
 * report why. The balance trigger gives the money back on delete.
 */
async function rollbackRepayment(transactionId: string, reason: string): Promise<never> {
  const { data, error } = await getSupabaseClient()
    .from('transactions')
    .delete()
    .eq('id', transactionId)
    .select('id')
  triggerRefresh()

  if (error || !data || data.length === 0) {
    console.error('Failed to roll back repayment transaction', transactionId, error)
    throw new Error(
      `${reason} Transaksi pembayarannya terlanjur tercatat dan gagal dibatalkan otomatis — hapus dulu di halaman Transaksi sebelum mencoba lagi.`
    )
  }
  throw new Error(`${reason} Pembayaran dibatalkan dan saldo dikembalikan. Silakan coba lagi.`)
}

export async function payPersonalLiability(
  liabilityId: string,
  amount: number,
  sourceAccount: string,
  paymentDate: string = new Date().toISOString().slice(0, 10),
  notes?: string
): Promise<{ success: boolean; newRemaining: number; transactionId?: string }> {
  const sb = getSupabaseClient()
  const userId = await getSessionUserId()
  if (!userId) {
    throw new Error('Sesi login berakhir. Masuk lagi lalu ulangi pembayaran.')
  }

  // Read the current debt from the cloud, not the cache: it may have been paid
  // from another tab or device. Debts created while the cloud was unavailable
  // (id "liab-…") exist only in the cache.
  const isLocalOnly = liabilityId.startsWith('liab-')
  let liability: PersonalLiability | undefined
  if (isLocalOnly) {
    liability = getPersonalLiabilities(userId).find(l => l.id === liabilityId)
  } else {
    const { data, error } = await sb
      .from('personal_liabilities')
      .select('*')
      .eq('id', liabilityId)
      .maybeSingle()
    if (error) {
      throw new Error(`Gagal memuat data utang, pembayaran belum dicatat: ${error.message}`)
    }
    liability = (data as PersonalLiability | null) ?? undefined
  }

  if (!liability) {
    throw new Error('Data utang personal tidak ditemukan')
  }
  if (liability.status === 'PAID' || liability.remaining_amount <= 0) {
    triggerRefresh()
    throw new Error('Utang ini sudah lunas, jadi pembayaran tidak dicatat lagi.')
  }
  if (!(amount > 0) || amount > liability.remaining_amount) {
    throw new Error(`Nominal pelunasan tidak valid. Maksimal Rp ${liability.remaining_amount.toLocaleString('id-ID')}`)
  }

  // 1. Record repayment expense transaction in Supabase
  // The PostgreSQL trigger trg_sync_account_balance will automatically deduct the balance from sourceAccount (e.g. BCA)
  const description = `Pelunasan pinjaman ke ${liability.creditor_name}${notes ? ` - ${notes}` : ''}`
  const tx = await insertClientTransaction({
    description,
    amount,
    category: 'Cicilan',
    source_account: sourceAccount,
    flow_type: 'EXPENSE',
    transaction_date: paymentDate,
    merchant_name: liability.creditor_name,
  })

  // 2. Update remaining liability balance and status, but only if the debt is
  // still what we read above; otherwise undo step 1.
  const newRemaining = liability.remaining_amount - amount
  const updatedData = {
    remaining_amount: newRemaining,
    status: (newRemaining === 0 ? 'PAID' : 'ACTIVE') as 'ACTIVE' | 'PAID',
    settled_at: newRemaining === 0 ? new Date().toISOString() : liability.settled_at,
    notes: `${liability.notes || ''} [Dibayar Rp ${amount.toLocaleString('id-ID')} via ${sourceAccount} pada ${paymentDate}]`.trim(),
    updated_at: new Date().toISOString(),
  }

  if (!isLocalOnly) {
    const { data: updatedRows, error: updateError } = await sb
      .from('personal_liabilities')
      .update(updatedData)
      .eq('id', liabilityId)
      .eq('remaining_amount', liability.remaining_amount)
      .eq('status', liability.status)
      .select('id')
    if (updateError) {
      console.error('Failed to update personal liability in Supabase:', updateError)
      await rollbackRepayment(tx.id, `Sisa utang gagal diperbarui (${updateError.message}).`)
    }
    if (!updatedRows || updatedRows.length === 0) {
      await rollbackRepayment(tx.id, 'Sisa utang sudah berubah, mungkin dibayar dari perangkat atau tab lain.')
    }
  }

  const updatedLiability: PersonalLiability = {
    ...liability,
    ...updatedData,
  }
  const saved = savePersonalLiabilities(
    userId,
    getPersonalLiabilities(userId).map(l => (l.id === liabilityId ? updatedLiability : l))
  )
  if (isLocalOnly && !saved) {
    await rollbackRepayment(tx.id, 'Sisa utang gagal disimpan di perangkat ini.')
  }

  // 3. Trigger realtime UI refresh
  triggerRefresh()

  return {
    success: true,
    newRemaining,
    transactionId: tx.id,
  }
}

export function addPersonalLiability(
  creditorName: string,
  title: string,
  amount: number,
  dueDateLabel?: string,
  sourceAccount?: string,
  notes?: string
): Promise<PersonalLiability> {
  return addPersonalLiabilityAsync(creditorName, title, amount, dueDateLabel, sourceAccount, notes)
}

export async function addPersonalLiabilityAsync(
  creditorName: string,
  title: string,
  amount: number,
  dueDateLabel?: string,
  sourceAccount?: string,
  notes?: string
): Promise<PersonalLiability> {
  const sb = getSupabaseClient()
  let newLiability: PersonalLiability | null = null
  let userId: string | null = null

  try {
    userId = await getSessionUserId()
    if (userId) {
      const payload = {
        user_id: userId,
        creditor_name: creditorName.trim(),
        title: title.trim(),
        principal_amount: amount,
        remaining_amount: amount,
        due_date_label: dueDateLabel?.trim() || 'Fleksibel',
        status: 'ACTIVE',
        source_account: sourceAccount || 'BCA',
        notes: notes?.trim() || null,
      }
      const { data, error } = await sb.from('personal_liabilities').insert(payload).select().single()
      if (!error && data) {
        newLiability = data as PersonalLiability
      }
    }
  } catch (err) {
    console.warn('Error saving personal liability to Supabase, fallback to localStorage:', err)
  }

  if (!newLiability) {
    newLiability = {
      id: `liab-${Date.now()}`,
      creditor_name: creditorName.trim(),
      title: title.trim(),
      principal_amount: amount,
      remaining_amount: amount,
      due_date_label: dueDateLabel?.trim() || 'Fleksibel',
      status: 'ACTIVE',
      source_account: sourceAccount || 'BCA',
      created_at: new Date().toISOString(),
      notes: notes?.trim() || undefined,
    }
  }

  const list = getPersonalLiabilities(userId)
  list.unshift(newLiability)
  savePersonalLiabilities(userId, list)
  triggerRefresh()
  return newLiability
}

export async function deletePersonalLiability(id: string): Promise<void> {
  try {
    const sb = getSupabaseClient()
    await sb.from('personal_liabilities').delete().eq('id', id)
  } catch (e) {
    console.warn('Error deleting personal liability from Supabase:', e)
  }
  const userId = await getSessionUserId()
  const filtered = getPersonalLiabilities(userId).filter(l => l.id !== id)
  savePersonalLiabilities(userId, filtered)
  triggerRefresh()
}
