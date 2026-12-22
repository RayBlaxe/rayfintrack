'use client'

import { ArrowDownRight, ArrowLeftRight, ArrowUpRight } from 'lucide-react'
import type { FlowType } from '@/types'
import { LABEL_CLASS } from '@/components/shared/FormDialog'
import { cn } from '@/lib/utils'

const OPTIONS = [
  {
    type: 'EXPENSE',
    label: 'Pengeluaran',
    icon: ArrowDownRight,
    activeClass: 'border-expense bg-expense/10 text-expense',
  },
  {
    type: 'INCOME',
    label: 'Pemasukan',
    icon: ArrowUpRight,
    activeClass: 'border-income bg-income/10 text-income',
  },
  {
    type: 'TRANSFER_INTERNAL',
    label: 'Transfer',
    icon: ArrowLeftRight,
    activeClass: 'border-info bg-info/10 text-info',
  },
] as const

interface Props {
  value: FlowType
  onChange: (type: FlowType) => void
}

export function FlowTypePicker({ value, onChange }: Props) {
  return (
    <fieldset>
      <legend className={LABEL_CLASS}>Jenis transaksi</legend>
      <div className="grid grid-cols-3 gap-2">
        {OPTIONS.map(({ type, label, icon: Icon, activeClass }) => {
          const active = value === type
          return (
            <button
              key={type}
              type="button"
              onClick={() => onChange(type)}
              aria-pressed={active}
              className={cn(
                'flex h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg border px-1 text-xs font-medium transition-colors sm:px-2 sm:text-sm',
                active ? activeClass : 'border-border text-muted-foreground hover:bg-surface-2'
              )}
            >
              <Icon className="hidden h-4 w-4 shrink-0 sm:block" aria-hidden="true" />
              {label}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
