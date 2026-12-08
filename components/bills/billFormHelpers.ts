import { addMonths, addQuarters, addWeeks, addYears, format, parseISO } from 'date-fns'
import { BillCycle, BillStatus } from '@/types'
import { formatRupiah } from '@/lib/formatters'

export const PROVIDER_PRESET_OPTIONS = [
  'PLN',
  'PDAM',
  'IndiHome',
  'Telkomsel',
  'Netflix',
  'Spotify',
  'YouTube',
  'Apple iCloud',
  'BPJS',
  'BCA',
  'Shopee',
  'GoPay',
  'Kredivo',
  'OVO',
  'DANA',
  'BNI',
  'BRI',
  'Mandiri',
  'CIMB Niaga',
  'BSI',
  'SeaBank',
  'Bank Jago',
] as const

export const BILL_STATUS_OPTIONS: { value: BillStatus; label: string }[] = [
  { value: 'ACTIVE', label: 'Aktif' },
  { value: 'PAUSED', label: 'Dijeda' },
  { value: 'DONE', label: 'Selesai' },
]

export function getTodayJakartaDateString(): string {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' })
}

export function getDefaultDueDateForCycle(cycle: BillCycle): string {
  const today = parseISO(getTodayJakartaDateString())
  switch (cycle) {
    case 'WEEKLY':
      return format(addWeeks(today, 1), 'yyyy-MM-dd')
    case 'MONTHLY':
      return format(addMonths(today, 1), 'yyyy-MM-dd')
    case 'QUARTERLY':
      return format(addQuarters(today, 1), 'yyyy-MM-dd')
    case 'SEMIANNUAL':
      return format(addMonths(today, 6), 'yyyy-MM-dd')
    case 'YEARLY':
      return format(addYears(today, 1), 'yyyy-MM-dd')
    case 'ONE_TIME':
      return format(today, 'yyyy-MM-dd')
  }
}

export function extractAmountDigits(raw: string): string {
  return raw.replace(/\D/g, '')
}

export function formatAmountDigits(digits: string): string {
  if (!digits) return ''
  const num = Number(digits)
  if (!Number.isFinite(num)) return ''
  return formatRupiah(num).replace(/^Rp[\s\u00A0]*/i, '')
}

export function numberToAmountDigits(amount: number | null | undefined): string {
  if (amount === null || amount === undefined) return ''
  const rounded = Math.round(Number(amount))
  return Number.isFinite(rounded) && rounded > 0 ? String(rounded) : ''
}
