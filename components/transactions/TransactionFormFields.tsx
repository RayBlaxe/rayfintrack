'use client'

import { useId, useMemo, useState } from 'react'
import Link from 'next/link'
import { ChevronDown } from 'lucide-react'
import type { FlowType } from '@/types'
import { ACCOUNT_LABELS, ACCOUNT_LOGOS, CATEGORY_EMOJI, MAX_TRANSACTION_AMOUNT } from '@/lib/constants'
import { defaultCategoryForFlow, isCategoryAllowedForFlow } from '@/lib/categoryBuckets'
import { extractDigits, formatAmountInput, formatDayLabel, formatRupiah } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import type { AppCategory } from '@/hooks/useCategories'
import { FIELD_CLASS, FieldError, FormField, LABEL_CLASS } from '@/components/shared/FormDialog'
import { FlowTypePicker } from '@/components/transactions/FlowTypePicker'
import {
  FUTURE_DATE_ERROR,
  getTodayDateString,
  type TransactionFormErrors,
  type TransactionFormValues,
} from '@/components/transactions/transactionForm'

// Popular categories offered as one-tap chips below the category select.
const QUICK_CATEGORY_NAMES: Record<FlowType, string[]> = {
  EXPENSE: ['Makanan & Minuman', 'Transportasi', 'Belanja', 'Tagihan & Utilitas', 'Hiburan', 'Kesehatan'],
  INCOME: ['Gaji', 'Freelance', 'Bisnis', 'Pemasukan', 'Lainnya'],
  TRANSFER_INTERNAL: ['Transfer Internal', 'Transfer'],
}

const QUICK_AMOUNTS = [10000, 25000, 50000, 100000, 250000, 500000]

const DESCRIPTION_PLACEHOLDER: Record<FlowType, string> = {
  EXPENSE: 'Makan siang, bensin, belanja bulanan...',
  INCOME: 'Gaji bulanan, bonus project, cashback...',
  TRANSFER_INTERNAL: 'Top up saldo, transfer antar rekening...',
}

const CHIP_CLASS = 'h-11 rounded-lg border text-xs font-medium transition-colors md:h-9'
const CHIP_IDLE = 'border-border text-muted-foreground hover:bg-surface-2 hover:text-foreground'

interface AmountFieldProps {
  /** Raw digits. */
  value: string
  onChange: (digits: string) => void
  error?: string
}

/** The dominant field of every transaction form. */
function AmountField({ value, onChange, error }: AmountFieldProps) {
  const id = useId()
  const errorId = `${id}-error`
  // Rounded for display only: stored amounts may carry decimals, and stripping
  // the separator would read as a number 100x too big.
  const display = value ? formatAmountInput(String(Math.round(Number(value)))) : ''

  return (
    <div>
      <label htmlFor={id} className={LABEL_CLASS}>
        Nominal
      </label>
      <div
        className={cn(
          'flex h-16 items-center gap-2 rounded-lg border bg-card px-3 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring',
          error ? 'border-expense' : 'border-input'
        )}
      >
        <span className="text-xl font-medium text-muted-foreground" aria-hidden="true">
          Rp
        </span>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={display}
          onChange={(e) => onChange(extractDigits(e.target.value).slice(0, 13))}
          placeholder="0"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={cn(
            'h-full w-full min-w-0 bg-transparent font-semibold tabular-nums text-foreground outline-none placeholder:text-muted-foreground',
            // Trillions still fit a 390px screen
            display.length > 13 ? 'text-2xl' : 'text-3xl'
          )}
        />
      </div>
      <FieldError id={errorId} message={error} />
    </div>
  )
}

interface Props {
  values: TransactionFormValues
  errors: TransactionFormErrors
  onChange: (patch: Partial<TransactionFormValues>) => void
  categories: AppCategory[]
  /** Wallets the user owns. */
  walletNames: string[]
  /** Adds one-tap amounts and categories, for entering a new transaction. */
  quickEntry?: boolean
  today?: string
  /** Called when the link to the wallets page is followed. */
  onLeave?: () => void
}

/** Shared body of the add, edit and AI draft forms. State and saving stay with the caller. */
export function TransactionFormFields({
  values,
  errors,
  onChange,
  categories,
  walletNames,
  quickEntry = false,
  today = getTodayDateString(),
  onLeave,
}: Props) {
  const { flowType, category, subcategory, sourceAccount, destinationAccount, transactionDate } = values
  const detailsId = useId()
  const [detailsOpen, setDetailsOpen] = useState(false)
  // An error on a collapsed field would be invisible, so open the section for it.
  if (errors.transactionDate && !detailsOpen) setDetailsOpen(true)

  const topCategories = useMemo(() => categories.filter((c) => !c.parent_category), [categories])
  const subcategories = useMemo(
    () => categories.filter((c) => c.parent_category === category),
    [categories, category]
  )

  // Income categories never show up for expenses and vice versa. The current
  // category stays listed so older rows show what they are really saved as.
  const allowedCategories = topCategories.filter((c) => isCategoryAllowedForFlow(c.name, flowType))
  const currentCategory = topCategories.find((c) => c.name === category)
  const isListed = allowedCategories.some((c) => c.name === category)

  const quickCategories = quickEntry
    ? QUICK_CATEGORY_NAMES[flowType]
        .map((name) => topCategories.find((c) => c.name === name))
        .filter((c): c is AppCategory => Boolean(c))
    : []

  const destinationOptions = walletNames.filter((name) => name !== sourceAccount)
  const isMissing = (name: string) => Boolean(name) && !walletNames.includes(name)

  const handleFlowTypeChange = (next: FlowType) => {
    onChange(
      isCategoryAllowedForFlow(category, next)
        ? { flowType: next }
        : { flowType: next, category: defaultCategoryForFlow(next), subcategory: '' }
    )
  }

  const walletOption = (name: string) => (
    <option key={name} value={name}>
      {ACCOUNT_LOGOS[name] || '💳'} {ACCOUNT_LABELS[name] ?? name}
      {isMissing(name) ? ' (tidak ada di dompet)' : ''}
    </option>
  )

  const detailsSummary = [
    transactionDate ? formatDayLabel(transactionDate) : null,
    values.merchantName.trim(),
    values.description.trim(),
    subcategory.trim(),
  ]
    .filter((part, index, parts) => part && parts.indexOf(part) === index)
    .join(' · ')

  return (
    <div className="space-y-4">
      <div>
        <AmountField value={values.amount} onChange={(amount) => onChange({ amount })} error={errors.amount} />
        {quickEntry && (
          <div className="mt-2 grid grid-cols-3 gap-1.5 sm:grid-cols-6">
            {QUICK_AMOUNTS.map((value) => (
              <button
                key={value}
                type="button"
                onClick={() =>
                  onChange({
                    amount: String(Math.min((Number(values.amount) || 0) + value, MAX_TRANSACTION_AMOUNT)),
                  })
                }
                aria-label={`Tambah ${formatRupiah(value)}`}
                className={cn(CHIP_CLASS, CHIP_IDLE, 'tabular-nums')}
              >
                +{value / 1000}rb
              </button>
            ))}
          </div>
        )}
      </div>

      <FlowTypePicker value={flowType} onChange={handleFlowTypeChange} />

      <div>
        <FormField label="Kategori">
          <select
            value={category}
            onChange={(e) => onChange({ category: e.target.value, subcategory: '' })}
            className={FIELD_CLASS}
          >
            {allowedCategories.map((c) => (
              <option key={c.name} value={c.name}>
                {c.emoji} {c.name} {c.is_custom ? '(Kustom)' : ''}
              </option>
            ))}
            {category && !isListed && (
              <option value={category}>
                {currentCategory?.emoji ?? CATEGORY_EMOJI[category] ?? '📦'} {category}
              </option>
            )}
          </select>
        </FormField>
        {quickCategories.length > 0 && (
          <div
            role="group"
            aria-label="Kategori cepat"
            // Padding keeps focus rings from being clipped by the scroller
            className="scrollbar-hide -mx-1 mt-1 flex gap-1.5 overflow-x-auto p-1 md:flex-wrap"
          >
            {quickCategories.map((c) => {
              const active = category === c.name
              return (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => onChange({ category: c.name, subcategory: '' })}
                  aria-pressed={active}
                  className={cn(
                    CHIP_CLASS,
                    'shrink-0 whitespace-nowrap px-2.5',
                    active ? 'border-primary bg-primary/10 text-primary' : CHIP_IDLE
                  )}
                >
                  {c.emoji} {c.name}
                </button>
              )
            })}
          </div>
        )}
      </div>

      {walletNames.length === 0 && (
        <div className="space-y-1 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm text-foreground">
          <p className="font-semibold">Belum ada rekening di dompet kamu.</p>
          <p>
            Tambahkan rekening atau dompet dulu di halaman{' '}
            <Link href="/wallets" onClick={onLeave} className="font-semibold underline underline-offset-2">
              Dompet
            </Link>{' '}
            supaya transaksi tercatat ke saldo yang benar.
          </p>
        </div>
      )}

      <div className={cn('grid grid-cols-1 gap-4', flowType === 'TRANSFER_INTERNAL' && 'sm:grid-cols-2')}>
        <FormField
          label={flowType === 'INCOME' ? 'Masuk ke rekening' : 'Sumber rekening'}
          error={errors.sourceAccount}
        >
          <select
            value={sourceAccount}
            onChange={(e) => {
              const next = e.target.value
              onChange(
                next === destinationAccount
                  ? { sourceAccount: next, destinationAccount: '' }
                  : { sourceAccount: next }
              )
            }}
            disabled={walletNames.length === 0 && !sourceAccount}
            className={FIELD_CLASS}
          >
            {!sourceAccount && (
              <option value="">{walletNames.length === 0 ? 'Belum ada rekening' : 'Pilih rekening'}</option>
            )}
            {isMissing(sourceAccount) && walletOption(sourceAccount)}
            {walletNames.map(walletOption)}
          </select>
        </FormField>

        {flowType === 'TRANSFER_INTERNAL' && (
          <FormField label="Tujuan rekening" error={errors.destinationAccount}>
            <select
              value={destinationAccount}
              onChange={(e) => onChange({ destinationAccount: e.target.value })}
              disabled={destinationOptions.length === 0 && !destinationAccount}
              className={FIELD_CLASS}
            >
              <option value="">{walletNames.length < 2 ? 'Butuh minimal 2 rekening' : 'Pilih akun tujuan'}</option>
              {destinationOptions.map(walletOption)}
              {isMissing(destinationAccount) && walletOption(destinationAccount)}
            </select>
          </FormField>
        )}
      </div>

      <div className="border-t border-border pt-2">
        <button
          type="button"
          onClick={() => setDetailsOpen((open) => !open)}
          aria-expanded={detailsOpen}
          aria-controls={detailsId}
          className="flex h-11 w-full items-center gap-3 rounded-lg text-sm font-medium text-foreground"
        >
          Detail lainnya
          {!detailsOpen && (
            <span className="min-w-0 flex-1 truncate text-right text-xs font-normal text-muted-foreground">
              {detailsSummary}
            </span>
          )}
          <ChevronDown
            className={cn(
              'ml-auto h-4 w-4 shrink-0 text-muted-foreground transition-transform',
              detailsOpen && 'rotate-180'
            )}
            aria-hidden="true"
          />
        </button>

        <div id={detailsId} hidden={!detailsOpen} className="space-y-4 pt-2">
          <FormField label="Merchant / toko / pihak terkait (opsional)">
            <input
              type="text"
              value={values.merchantName}
              onChange={(e) => onChange({ merchantName: e.target.value })}
              placeholder="Indomaret, Tokopedia, Kopi Kenangan, Rekan..."
              className={FIELD_CLASS}
            />
          </FormField>

          <FormField
            label="Deskripsi (opsional)"
            hint="Jika kosong, nama merchant atau kategori dipakai otomatis."
          >
            <input
              type="text"
              value={values.description}
              onChange={(e) => onChange({ description: e.target.value })}
              placeholder={DESCRIPTION_PLACEHOLDER[flowType]}
              className={FIELD_CLASS}
            />
          </FormField>

          <FormField
            label="Tanggal"
            error={errors.transactionDate ?? (transactionDate > today ? FUTURE_DATE_ERROR : undefined)}
          >
            <input
              type="date"
              max={today}
              value={transactionDate}
              onChange={(e) => onChange({ transactionDate: e.target.value })}
              className={cn(FIELD_CLASS, 'tabular-nums')}
            />
          </FormField>

          {subcategories.length > 0 ? (
            <div className="grid grid-cols-2 items-end gap-2">
              <FormField label="Subkategori (opsional)">
                <select
                  value={subcategory}
                  onChange={(e) => onChange({ subcategory: e.target.value })}
                  className={FIELD_CLASS}
                >
                  <option value="">Pilih subkategori</option>
                  {subcategories.map((s) => (
                    <option key={s.name} value={s.name}>
                      {s.emoji} {s.name}
                    </option>
                  ))}
                  {subcategory && !subcategories.some((s) => s.name === subcategory) && (
                    <option value={subcategory}>{subcategory}</option>
                  )}
                </select>
              </FormField>
              <input
                type="text"
                aria-label="Subkategori kustom"
                value={subcategory}
                onChange={(e) => onChange({ subcategory: e.target.value })}
                placeholder="Atau ketik kustom..."
                className={FIELD_CLASS}
              />
            </div>
          ) : (
            <FormField label="Subkategori (opsional)">
              <input
                type="text"
                value={subcategory}
                onChange={(e) => onChange({ subcategory: e.target.value })}
                placeholder="Servis kendaraan, ganti oli, snack..."
                className={FIELD_CLASS}
              />
            </FormField>
          )}
        </div>
      </div>
    </div>
  )
}
