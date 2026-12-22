export function formatRupiah(amount: number): string {
  const abs = Math.abs(amount)
  // Intl id-ID emits a non-breaking space before the amount; normalize it to a
  // plain space so DOM copy, tests and screenshots stay consistent ("Rp 22.283").
  const formatted = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })
    .format(abs)
    .replace(/\u00a0/g, ' ')
  return amount < 0 ? `-${formatted}` : formatted
}

/** Display digits with Indonesian thousands separators ("50000" → "50.000"). */
export function formatAmountInput(digits: string): string {
  const clean = digits.replace(/\D/g, '')
  if (!clean) return ''
  return new Intl.NumberFormat('id-ID').format(Number(clean))
}

/** Extract raw digits from a formatted amount input ("50.000" → "50000"). */
export function extractDigits(raw: string): string {
  return raw.replace(/\D/g, '')
}

/** One decimal with the Indonesian decimal comma (1.5 → "1,5"). */
function toDecimalComma(value: number): string {
  return value.toFixed(1).replace('.', ',')
}

/** Unsigned compact magnitude: "1,5jt", "250rb", "2,0M", "900". */
function compactMagnitude(abs: number): string {
  if (abs >= 1_000_000_000) return `${toDecimalComma(abs / 1_000_000_000)}M`
  if (abs >= 1_000_000) return `${toDecimalComma(abs / 1_000_000)}jt`
  if (abs >= 1_000) return `${Math.round(abs / 1_000)}rb`
  return `${Math.round(abs)}`
}

export function formatRupiahCompact(amount: number): string {
  return `${amount < 0 ? '-' : ''}Rp ${compactMagnitude(Math.abs(amount))}`
}

/** Same as formatRupiahCompact without the "Rp" prefix, for very tight cells. */
export function formatRupiahUltraCompact(amount: number): string {
  return `${amount < 0 ? '-' : ''}${compactMagnitude(Math.abs(amount))}`
}

/** Whole percentage. A share above zero never reads as "0%". */
export function formatPercent(value: number): string {
  if (value > 0 && value < 1) return '<1%'
  return `${Math.round(value)}%`
}

export function formatDate(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString('id-ID', {
    day: '2-digit', month: 'short', year: 'numeric',
    timeZone: 'Asia/Jakarta',
  })
}

export function formatDateShort(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString('id-ID', {
    day: '2-digit', month: 'short',
    timeZone: 'Asia/Jakarta',
  })
}

/** Heading for a day of transactions: "Hari ini", "Kemarin" or "Sen, 21 Des". */
export function formatDayLabel(dateStr: string): string {
  if (isToday(dateStr)) return 'Hari ini'
  const yesterday = new Date(Date.now() - MS_PER_DAY)
  if (dateStr === yesterday.toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' })) return 'Kemarin'
  return new Date(`${dateStr}T00:00:00+07:00`).toLocaleDateString('id-ID', {
    weekday: 'short', day: 'numeric', month: 'short',
    timeZone: 'Asia/Jakarta',
  })
}

/** Inclusive range of YYYY-MM-DD dates: "1–22 Des 2026", "1 Okt–22 Des 2026". */
export function formatDateRange(start: string, end: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric', month: 'short', year: 'numeric',
    timeZone: 'UTC',
  }).formatRange(new Date(`${start}T00:00:00Z`), new Date(`${end}T00:00:00Z`))
}

export function formatMonthYear(date: Date): string {
  return date.toLocaleDateString('id-ID', {
    month: 'long', year: 'numeric',
    timeZone: 'Asia/Jakarta',
  })
}

export function getMonthYearKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  return `${y}-${m}`
}

export function getStartOfMonth(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-01`
}

export function getEndOfMonth(date: Date): string {
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`
}

export function getDaysRemainingInMonth(date: Date = new Date()): number {
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  return Math.max(lastDay - date.getDate() + 1, 1)
}

/**
 * Representative date for a month picked in the UI: today for the current
 * month (so day-based figures stay correct), the last day for past months
 * (the month is complete), the first day for future months.
 * `monthIndex` is 0-based and may overflow into neighbouring years.
 */
export function resolveMonthDate(year: number, monthIndex: number, now: Date = new Date()): Date {
  const firstDay = new Date(year, monthIndex, 1)
  const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  if (firstDay.getTime() === currentMonthStart.getTime()) return new Date(now)
  if (firstDay < currentMonthStart) return new Date(year, monthIndex + 1, 0)
  return firstDay
}

export function parseMonthYear(key: string): Date {
  const [y, m] = key.split('-').map(Number)
  return new Date(y, m - 1, 1)
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}

/** Returns the first day-of-week (Monday=0, Sunday=6) for a given month */
export function getFirstDayOfWeek(year: number, month: number): number {
  const dow = new Date(year, month - 1, 1).getDay() // 0=Sun
  return dow === 0 ? 6 : dow - 1 // Monday-first
}

export function isToday(dateStr: string): boolean {
  return dateStr === new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' })
}

/** Calendar days until a deadline in WIB: 0 on the day itself, negative once it has passed. */
export function deadlineDaysLeft(deadline: string | null): number | null {
  if (!deadline) return null
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' })
  return Math.round((Date.parse(deadline.slice(0, 10)) - Date.parse(today)) / MS_PER_DAY)
}

const MS_PER_DAY = 24 * 60 * 60 * 1000
const MAX_PAST_DAYS = 365
const MAX_FUTURE_DAYS = 7

function parseYmdToUtcMs(year: number, month: number, day: number): number | null {
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    year < 1000 ||
    year > 9999 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return null
  }
  const ms = Date.UTC(year, month - 1, day)
  if (Number.isNaN(ms)) return null
  const d = new Date(ms)
  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month - 1 ||
    d.getUTCDate() !== day
  ) {
    return null
  }
  return ms
}

/**
 * Pure date sanitizer for AI-extracted transaction dates.
 * Accepts 'YYYY-MM-DD' and 'DD/MM/YYYY' (converted to 'YYYY-MM-DD').
 * Rejects invalid calendar dates, dates > 365 days in the past, and dates > 7 days in the future
 * relative to todayWib; always falls back to todayWib without throwing.
 */
export function sanitizeTransactionDate(rawDate: string | null, todayWib: string): string {
  if (typeof rawDate !== 'string' || typeof todayWib !== 'string') {
    return todayWib
  }

  const todayMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(todayWib.trim())
  if (!todayMatch) {
    return todayWib
  }
  const todayMs = parseYmdToUtcMs(
    Number(todayMatch[1]),
    Number(todayMatch[2]),
    Number(todayMatch[3])
  )
  if (todayMs === null) {
    return todayWib
  }

  const trimmed = rawDate.trim()
  if (!trimmed) {
    return todayWib
  }

  let year: number
  let month: number
  let day: number

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed)
  const dmyMatch = isoMatch ? null : /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed)

  if (isoMatch) {
    year = Number(isoMatch[1])
    month = Number(isoMatch[2])
    day = Number(isoMatch[3])
  } else if (dmyMatch) {
    day = Number(dmyMatch[1])
    month = Number(dmyMatch[2])
    year = Number(dmyMatch[3])
  } else {
    return todayWib
  }

  const candidateMs = parseYmdToUtcMs(year, month, day)
  if (candidateMs === null) {
    return todayWib
  }

  const diffDays = Math.round((candidateMs - todayMs) / MS_PER_DAY)
  if (diffDays < -MAX_PAST_DAYS || diffDays > MAX_FUTURE_DAYS) {
    return todayWib
  }

  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}
