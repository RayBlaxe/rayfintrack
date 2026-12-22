'use client'

import { TrendingUp } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { EmptyState } from '@/components/shared/StateFeedback'
import type { CashflowMonth } from '@/lib/insights'
import { formatRupiah, formatRupiahCompact } from '@/lib/formatters'

const SERIES = [
  { key: 'income', label: 'Pemasukan', color: 'var(--income)', dot: 'bg-income' },
  { key: 'expense', label: 'Pengeluaran', color: 'var(--expense)', dot: 'bg-expense' },
] as const

const AXIS_TICK = { fontSize: 12, fill: 'var(--muted-foreground)' }

function CashflowTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload?: CashflowMonth }> }) {
  const month = payload?.[0]?.payload
  if (!active || !month) return null
  return (
    <div className="space-y-1.5 rounded-lg border border-border bg-popover p-3 text-xs shadow-md">
      <p className="font-semibold text-foreground">{month.label}</p>
      {SERIES.map(({ key, label, dot }) => (
        <div key={key} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <span className={`h-2 w-2 rounded-full ${dot}`} />
            {label}
          </span>
          <span className="font-semibold tabular-nums text-foreground">{formatRupiah(month[key])}</span>
        </div>
      ))}
    </div>
  )
}

/** Income vs spending for the last 6 months, whatever period is selected. */
export function CashflowChart({ months }: { months: CashflowMonth[] }) {
  const hasData = months.some((m) => m.income > 0 || m.expense > 0)

  return (
    <section
      aria-labelledby="cashflow-title"
      className="relative h-full rounded-xl border border-border bg-card p-4 md:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="cashflow-title" className="text-base font-semibold text-foreground">
          Arus kas 6 bulan terakhir
        </h3>
        <div className="flex items-center gap-4 text-xs text-muted-foreground" aria-hidden="true">
          {SERIES.map(({ key, label, dot }) => (
            <span key={key} className="flex items-center gap-1.5">
              <span className={`h-2.5 w-2.5 rounded-full ${dot}`} />
              {label}
            </span>
          ))}
        </div>
      </div>

      {hasData ? (
        <>
          <div className="mt-4 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={months} margin={{ top: 8, right: 0, left: 0, bottom: 0 }} barGap={2}>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="label" tick={AXIS_TICK} axisLine={false} tickLine={false} />
                <YAxis
                  tickFormatter={(v: number) => (v === 0 ? '' : formatRupiahCompact(v))}
                  tick={AXIS_TICK}
                  axisLine={false}
                  tickLine={false}
                  width={64}
                />
                <Tooltip content={<CashflowTooltip />} cursor={{ fill: 'var(--surface-2)' }} />
                {SERIES.map(({ key, label, color }) => (
                  <Bar key={key} dataKey={key} name={label} fill={color} radius={[4, 4, 0, 0]} maxBarSize={20} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
          <table className="sr-only">
            <caption>Pemasukan dan pengeluaran per bulan</caption>
            <thead>
              <tr>
                <th scope="col">Bulan</th>
                <th scope="col">Pemasukan</th>
                <th scope="col">Pengeluaran</th>
              </tr>
            </thead>
            <tbody>
              {months.map((m) => (
                <tr key={m.month}>
                  <th scope="row">{m.label}</th>
                  <td>{formatRupiah(m.income)}</td>
                  <td>{formatRupiah(m.expense)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <EmptyState
          className="h-60 justify-center"
          icon={TrendingUp}
          title="Belum ada data arus kas"
          description="Belum ada pemasukan atau pengeluaran dalam 6 bulan terakhir."
        />
      )}
    </section>
  )
}
