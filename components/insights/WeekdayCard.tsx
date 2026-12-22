'use client'

import { Bar, BarChart, Rectangle, ResponsiveContainer, Tooltip, XAxis, type BarShapeProps } from 'recharts'
import { StatRow } from '@/components/shared/StatRow'
import { MIN_PATTERN_DAYS, type DailyPattern, type WeekdayStat } from '@/lib/insights'
import { formatRupiah, formatRupiahCompact } from '@/lib/formatters'

function WeekdayTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload?: WeekdayStat }> }) {
  const day = payload?.[0]?.payload
  if (!active || !day) return null
  return (
    <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="font-semibold tabular-nums text-foreground">{formatRupiah(day.average)}</p>
      <p className="mt-0.5 text-muted-foreground">
        Rata-rata {day.name}, dari {day.days} hari
      </p>
    </div>
  )
}

/** Average spending per day of the week, with the highest day standing out. */
export function WeekdayCard({ daily }: { daily: DailyPattern }) {
  const { peak, weekdays, workdayAverage, weekendAverage } = daily
  const enoughDays = daily.days >= MIN_PATTERN_DAYS

  const renderBar = (props: BarShapeProps) => (
    <Rectangle {...props} fillOpacity={(props.payload as WeekdayStat).name === peak?.name ? 1 : 0.4} />
  )

  return (
    <section
      aria-labelledby="weekday-title"
      className="relative flex h-full flex-col rounded-xl border border-border bg-card p-4 md:p-5"
    >
      <h3 id="weekday-title" className="text-base font-semibold text-foreground">
        Rata-rata per hari dalam seminggu
      </h3>
      <p className="mt-0.5 text-sm text-muted-foreground">
        {!enoughDays ? (
          `Baru ${daily.days} hari. Polanya mulai terbaca setelah ${MIN_PATTERN_DAYS} hari.`
        ) : peak ? (
          <>
            Tertinggi di hari <span className="font-semibold text-foreground">{peak.name}</span>, rata-rata{' '}
            <span className="font-semibold tabular-nums text-foreground">{formatRupiah(peak.average)}</span>
          </>
        ) : (
          'Belum ada pengeluaran.'
        )}
      </p>

      <div className="mt-4 h-44 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={weekdays} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
            <XAxis
              dataKey="short"
              interval={0}
              tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
              axisLine={{ stroke: 'var(--border)' }}
              tickLine={false}
            />
            <Tooltip content={<WeekdayTooltip />} cursor={{ fill: 'var(--surface-2)' }} />
            <Bar dataKey="average" fill="var(--expense)" radius={[4, 4, 0, 0]} maxBarSize={24} shape={renderBar} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <table className="sr-only">
        <caption>Rata-rata pengeluaran per hari dalam seminggu</caption>
        <tbody>
          {weekdays.map((d) => (
            <tr key={d.name}>
              <th scope="row">{d.name}</th>
              <td>{formatRupiah(d.average)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <StatRow
        className="mt-4 border-t border-border pt-4"
        items={[
          {
            label: 'Hari kerja, per hari',
            value: workdayAverage === null ? '–' : formatRupiahCompact(workdayAverage),
          },
          {
            label: 'Akhir pekan, per hari',
            value: weekendAverage === null ? '–' : formatRupiahCompact(weekendAverage),
          },
        ]}
      />
    </section>
  )
}
