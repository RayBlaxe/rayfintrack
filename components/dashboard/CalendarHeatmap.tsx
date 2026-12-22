'use client'

import { useMemo } from 'react'
import { DailyExpenseMap } from '@/types'
import { formatDate, formatRupiah, formatRupiahUltraCompact, isToday } from '@/lib/formatters'
import { cn } from '@/lib/utils'

interface Props {
  year: number
  month: number
  dailyExpenses: DailyExpenseMap
  selectedDate: string | null
  onSelectDate: (date: string | null) => void
}

const WEEKDAYS = [
  { short: 'Sen', long: 'Senin' },
  { short: 'Sel', long: 'Selasa' },
  { short: 'Rab', long: 'Rabu' },
  { short: 'Kam', long: 'Kamis' },
  { short: 'Jum', long: 'Jumat' },
  { short: 'Sab', long: 'Sabtu' },
  { short: 'Min', long: 'Minggu' },
]

/** One hue, light → strong. Index = intensity level; 0 is "no spending". The
 *  strongest step is close to solid, so its text takes the card color. */
const LEVEL_CLASSES = [
  'text-foreground hover:bg-surface-2',
  'bg-expense/10 text-foreground hover:bg-expense/15',
  'bg-expense/20 text-foreground hover:bg-expense/25',
  'bg-expense/35 text-foreground hover:bg-expense/40',
  'bg-expense/50 text-foreground hover:bg-expense/55',
  'bg-expense text-card hover:bg-expense/90',
]

/** Local calendar date as YYYY-MM-DD (never via toISOString, which shifts to UTC). */
function toLocalDateStr(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/**
 * Level 1–5 by rank among the month's spending days (quintiles). Rank rather
 * than share of the maximum, so one rent payment doesn't wash out every other day.
 */
function buildLevelLookup(amounts: number[]): (amount: number) => number {
  const sorted = amounts.filter((a) => a > 0).sort((a, b) => a - b)
  return (amount) => {
    if (amount <= 0 || sorted.length === 0) return 0
    const atOrBelow = sorted.filter((a) => a <= amount).length
    return Math.max(Math.ceil((atOrBelow / sorted.length) * 5), 1)
  }
}

export function CalendarHeatmap({ year, month, dailyExpenses, selectedDate, onSelectDate }: Props) {
  const days = useMemo(() => {
    const count = new Date(year, month, 0).getDate()
    return Array.from({ length: count }, (_, i) => toLocalDateStr(new Date(year, month - 1, i + 1)))
  }, [year, month])

  const levelOf = useMemo(
    () => buildLevelLookup(days.map((d) => dailyExpenses[d] ?? 0)),
    [days, dailyExpenses]
  )

  // Monday-first column of the 1st (1–7).
  const firstColumn = ((new Date(year, month - 1, 1).getDay() + 6) % 7) + 1

  return (
    <section
      aria-labelledby="calendar-title"
      className="rounded-xl border border-border bg-card p-4 md:p-5"
    >
      <h2 id="calendar-title" className="text-base font-semibold text-foreground">
        Kalender pengeluaran
      </h2>
      <p className="mt-0.5 text-xs text-muted-foreground">Pilih tanggal untuk menyaring daftar transaksi.</p>

      <div className="mt-4 grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground" aria-hidden="true">
        {WEEKDAYS.map((d) => (
          <span key={d.short} className="pb-1">
            {d.short}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {days.map((dateStr, index) => {
          const expense = dailyExpenses[dateStr] ?? 0
          const selected = selectedDate === dateStr
          const today = isToday(dateStr)
          const weekday = WEEKDAYS[(firstColumn - 1 + index) % 7].long
          return (
            <button
              key={dateStr}
              type="button"
              onClick={() => onSelectDate(selected ? null : dateStr)}
              aria-pressed={selected}
              aria-current={today ? 'date' : undefined}
              aria-label={`${weekday}, ${formatDate(dateStr)}: ${
                expense > 0 ? `pengeluaran ${formatRupiah(expense)}` : 'tidak ada pengeluaran'
              }`}
              style={index === 0 ? { gridColumnStart: firstColumn } : undefined}
              className={cn(
                'flex h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg text-xs leading-none tabular-nums transition-colors',
                LEVEL_CLASSES[levelOf(expense)],
                selected && 'ring-2 ring-foreground ring-offset-2 ring-offset-card'
              )}
            >
              <span className={cn(today && 'font-semibold underline decoration-2 underline-offset-2')}>{index + 1}</span>
              {expense > 0 && (
                <span className="font-semibold tracking-tight">{formatRupiahUltraCompact(expense)}</span>
              )}
            </button>
          )
        })}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 text-xs text-muted-foreground">
        <span>Dibanding hari lain di bulan ini</span>
        <span className="flex shrink-0 items-center gap-1" aria-hidden="true">
          <span className="mr-1">Rendah</span>
          {LEVEL_CLASSES.slice(1).map((level) => (
            <span key={level} className={cn('h-3 w-3 rounded-sm', level.split(' ')[0])} />
          ))}
          <span className="ml-1">Tinggi</span>
        </span>
      </div>
    </section>
  )
}
