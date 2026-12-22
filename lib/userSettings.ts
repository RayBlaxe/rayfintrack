/**
 * Shared types/constants/helpers for cloud-synced user preferences
 * (`public.user_settings`). LocalStorage remains the offline/fallback store so
 * the app keeps working when the table has not been migrated yet.
 */

export interface UserSettingsRow {
  user_id: string
  custom_baseline: number | null
  daily_food_limit: number | null
  last_used_account: string | null
  updated_at?: string
}

export interface UserSettingsValues {
  custom_baseline: number | null
  daily_food_limit: number | null
  last_used_account: string | null
}

export type UserSettingsPatch = Partial<UserSettingsValues>

export const EMPTY_USER_SETTINGS: UserSettingsValues = {
  custom_baseline: null,
  daily_food_limit: null,
  last_used_account: null,
}

export const LOCAL_DAILY_SETTINGS_PREFIX = 'rayfin_daily_budget_settings_'

// Base names only — always go through userScopedKey(). Older versions stored
// data under the bare names, shared by everyone on the device. Nobody can tell
// whose data that is, so it is never read or uploaded, only removed on logout.
export const LOCAL_FINANCIAL_SETTINGS_KEY = 'rayfin_financial_settings_v1'
export const LOCAL_LIABILITIES_KEY = 'rayfin_personal_liabilities_v1'
const LOCAL_LAST_ACCOUNT_KEY = 'rayfin_last_account_v1'

export function userScopedKey(baseKey: string, userId: string): string {
  return `${baseKey}:${userId}`
}

/** Remove cached income target, last wallet and debts from this device. */
export function clearLocalUserData(): void {
  if (typeof window === 'undefined') return
  const baseKeys = [LOCAL_FINANCIAL_SETTINGS_KEY, LOCAL_LIABILITIES_KEY, LOCAL_LAST_ACCOUNT_KEY]
  try {
    for (const key of Object.keys(localStorage)) {
      if (baseKeys.some((base) => key === base || key.startsWith(`${base}:`))) {
        localStorage.removeItem(key)
      }
    }
  } catch {
    // ignore storage errors
  }
}

export function readLocalLastAccount(userId: string | null | undefined): string | null {
  if (typeof window === 'undefined' || !userId) return null
  try {
    return localStorage.getItem(userScopedKey(LOCAL_LAST_ACCOUNT_KEY, userId))?.trim() || null
  } catch {
    return null
  }
}

export function writeLocalLastAccount(userId: string | null | undefined, account: string): void {
  if (typeof window === 'undefined' || !userId) return
  try {
    localStorage.setItem(userScopedKey(LOCAL_LAST_ACCOUNT_KEY, userId), account)
  } catch {
    // ignore storage errors
  }
}

function positiveNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const num = Number(value)
  return Number.isFinite(num) && num > 0 ? num : null
}

/**
 * Read the last-known settings from localStorage. Always safe (never throws),
 * and returns nulls when no local value exists.
 */
export function readLocalUserSettings(userId: string): UserSettingsValues {
  const result: UserSettingsValues = { ...EMPTY_USER_SETTINGS }
  if (typeof window === 'undefined') return result

  try {
    const rawFinancial = localStorage.getItem(userScopedKey(LOCAL_FINANCIAL_SETTINGS_KEY, userId))
    if (rawFinancial) {
      const parsed = JSON.parse(rawFinancial)
      result.custom_baseline = positiveNumber(parsed?.estimatedMonthlyIncome)
    }
  } catch {
    // ignore malformed local cache
  }

  try {
    const rawDaily = localStorage.getItem(`${LOCAL_DAILY_SETTINGS_PREFIX}${userId}`)
    if (rawDaily) {
      const parsed = JSON.parse(rawDaily)
      result.daily_food_limit = positiveNumber(parsed?.foodDailyLimit)
    }
  } catch {
    // ignore malformed local cache
  }

  result.last_used_account = readLocalLastAccount(userId)

  return result
}

/**
 * Detect the PostgREST error returned when the user_settings migration has not
 * been applied yet (missing relation or schema cache miss).
 */
export function isMissingUserSettingsTableError(
  error: { code?: string | null; message?: string | null; details?: string | null } | null | undefined
): boolean {
  if (!error) return false
  const code = error.code ?? ''
  const text = `${error.message ?? ''} ${error.details ?? ''}`
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    /relation ["']?public\.user_settings["']? does not exist/i.test(text) ||
    /could not find the table ["']?public\.user_settings["']?/i.test(text) ||
    /user_settings.*schema cache/i.test(text)
  )
}
