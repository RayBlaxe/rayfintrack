'use client'

import { Pie, PieChart, ResponsiveContainer, Sector, Tooltip, type PieSectorShapeProps } from 'recharts'
import type { CategorySlice } from '@/lib/insights'
import { formatPercent, formatRupiah, formatRupiahCompact } from '@/lib/formatters'

interface Props {
  slices: CategorySlice[]
  total: number
  selectedId: string | null
  onToggle: (id: string) => void
}

/** Above this the full amount no longer fits inside the ring. */
const COMPACT_TOTAL_FROM = 100_000_000

function SliceTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload?: CategorySlice }> }) {
  const slice = payload?.[0]?.payload
  if (!active || !slice) return null
  return (
    <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="font-semibold tabular-nums text-foreground">
        {formatRupiah(slice.amount)} ({formatPercent(slice.share)})
      </p>
      <p className="mt-0.5 flex items-center gap-1.5 text-muted-foreground">
        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: slice.color }} />
        {slice.label}
      </p>
    </div>
  )
}

/**
 * Spending by category. Pointer only: pair it with a legend of buttons, which is
 * what keyboard and screen reader users operate.
 */
export function SpendingDonutChart({ slices, total, selectedId, onToggle }: Props) {
  // Palette order, not size order: the palette only guarantees that neighbours
  // in this order can be told apart.
  const ordered = [...slices].sort((a, b) => a.slot - b.slot)

  const renderSlice = (props: PieSectorShapeProps) => {
    const slice = props.payload as CategorySlice
    const selected = slice.id === selectedId
    return (
      <Sector
        cx={props.cx}
        cy={props.cy}
        innerRadius={props.innerRadius}
        outerRadius={selected || props.isActive ? props.outerRadius + 4 : props.outerRadius}
        startAngle={props.startAngle}
        endAngle={props.endAngle}
        fill={slice.color}
        fillOpacity={selectedId !== null && !selected ? 0.35 : 1}
        stroke="var(--card)"
        strokeWidth={2}
        className="cursor-pointer outline-none transition-[fill-opacity] duration-200"
      />
    )
  }

  return (
    <div className="relative mx-auto h-52 w-52 shrink-0" aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart accessibilityLayer={false}>
          <Pie
            data={ordered}
            dataKey="amount"
            nameKey="label"
            innerRadius="68%"
            outerRadius="94%"
            startAngle={90}
            endAngle={-270}
            animationBegin={0}
            animationDuration={400}
            shape={renderSlice}
            onClick={(_, index) => onToggle(ordered[index].id)}
          />
          <Tooltip content={<SliceTooltip />} wrapperStyle={{ zIndex: 10 }} />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-xs text-muted-foreground">Total</span>
        <span className="text-base font-semibold tabular-nums text-foreground">
          {total >= COMPACT_TOTAL_FROM ? formatRupiahCompact(total) : formatRupiah(total)}
        </span>
      </div>
    </div>
  )
}
