'use client'

import { Account, BillCycle, BillStatus, BillType } from '@/types'
import { ACCOUNT_LABELS, BILL_CYCLE_LABELS, BILL_TYPE_META } from '@/lib/constants'
import { extractDigits, formatAmountInput, formatRupiah } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { FIELD_CLASS, FormField } from '@/components/shared/FormDialog'
import { Switch } from '@/components/ui/switch'
import { ProviderLogo } from './ProviderLogo'
import { BILL_STATUS_OPTIONS, PROVIDER_PRESET_OPTIONS } from './billFormHelpers'

export interface BillFormValues {
  name: string
  provider: string
  bill_type: BillType
  /** Raw digits, e.g. "150000". */
  amountDigits: string
  cycle: BillCycle
  due_date: string
  reminder_days_before: string
  autopay: boolean
  source_account: string
  status: BillStatus
  notes: string
}

interface BillFormFieldsProps {
  values: BillFormValues
  accounts: Account[]
  showStatus?: boolean
  onChange: <K extends keyof BillFormValues>(key: K, value: BillFormValues[K]) => void
  onCycleChange?: (cycle: BillCycle) => void
}

/** Shared body of the add and edit bill forms. State, errors and saving stay with the caller. */
export function BillFormFields({
  values,
  accounts,
  showStatus = false,
  onChange,
  onCycleChange,
}: BillFormFieldsProps) {
  const isCreditCard = values.bill_type === 'CREDIT_CARD'

  const matchedPreset = PROVIDER_PRESET_OPTIONS.find(
    (p) => p.toLowerCase() === values.provider.trim().toLowerCase()
  )

  const hasMissingAccount =
    Boolean(values.source_account) &&
    !accounts.some((a) => a.account_name === values.source_account)

  return (
    <div className="space-y-4">
      <FormField label="Nama tagihan">
        <input
          name="name"
          type="text"
          required
          value={values.name}
          onChange={(e) => onChange('name', e.target.value)}
          placeholder="Contoh: Listrik Rumah, Netflix Keluarga"
          className={FIELD_CLASS}
        />
      </FormField>

      {/* Free text, with the common providers one pick away */}
      <div className="grid grid-cols-1 items-end gap-2 sm:grid-cols-2">
        <FormField label="Penyedia">
          <input
            name="provider"
            type="text"
            required
            value={values.provider}
            onChange={(e) => onChange('provider', e.target.value)}
            placeholder="Contoh: Biznet"
            className={FIELD_CLASS}
          />
        </FormField>
        <select
          aria-label="Pilih penyedia dari daftar"
          value={matchedPreset ?? ''}
          onChange={(e) => {
            if (e.target.value) onChange('provider', e.target.value)
          }}
          className={FIELD_CLASS}
        >
          <option value="">Atau pilih dari daftar</option>
          {PROVIDER_PRESET_OPTIONS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label={isCreditCard ? 'Total tagihan (Rp)' : 'Nominal tagihan (Rp)'}>
          <input
            name="amount"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            required
            value={formatAmountInput(values.amountDigits)}
            onChange={(e) => onChange('amountDigits', extractDigits(e.target.value).slice(0, 13))}
            placeholder="150.000"
            className={cn(FIELD_CLASS, 'font-semibold tabular-nums')}
          />
        </FormField>

        <FormField label="Jenis tagihan">
          <select
            name="bill_type"
            value={values.bill_type}
            onChange={(e) => onChange('bill_type', e.target.value as BillType)}
            className={FIELD_CLASS}
          >
            {(Object.keys(BILL_TYPE_META) as BillType[]).map((type) => (
              <option key={type} value={type}>
                {BILL_TYPE_META[type].icon} {BILL_TYPE_META[type].label}
              </option>
            ))}
          </select>
        </FormField>

        <FormField label="Siklus pembayaran">
          <select
            name="cycle"
            value={values.cycle}
            onChange={(e) => {
              const nextCycle = e.target.value as BillCycle
              if (onCycleChange) {
                onCycleChange(nextCycle)
              } else {
                onChange('cycle', nextCycle)
              }
            }}
            className={FIELD_CLASS}
          >
            {(Object.entries(BILL_CYCLE_LABELS) as [BillCycle, string][]).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </FormField>

        <FormField label="Jatuh tempo berikutnya">
          <input
            name="due_date"
            type="date"
            required
            value={values.due_date}
            onChange={(e) => onChange('due_date', e.target.value)}
            className={cn(FIELD_CLASS, 'tabular-nums')}
          />
        </FormField>

        <FormField label="Rekening sumber">
          <select
            name="source_account"
            value={values.source_account}
            onChange={(e) => onChange('source_account', e.target.value)}
            className={FIELD_CLASS}
          >
            <option value="">Tanpa akun</option>
            {hasMissingAccount && (
              <option value={values.source_account}>
                {ACCOUNT_LABELS[values.source_account] ?? values.source_account}
              </option>
            )}
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.account_name}>
                {ACCOUNT_LABELS[acc.account_name] ?? acc.account_name}
              </option>
            ))}
          </select>
        </FormField>

        <FormField label="Ingatkan berapa hari sebelumnya">
          <input
            name="reminder_days_before"
            type="number"
            min="0"
            max="60"
            value={values.reminder_days_before}
            onChange={(e) => onChange('reminder_days_before', e.target.value)}
            className={cn(FIELD_CLASS, 'tabular-nums')}
          />
        </FormField>

        {showStatus && (
          <FormField label="Status tagihan">
            <select
              name="status"
              value={values.status}
              onChange={(e) => onChange('status', e.target.value as BillStatus)}
              className={FIELD_CLASS}
            >
              {BILL_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </FormField>
        )}
      </div>

      <label className="flex min-h-11 items-center justify-between gap-3">
        <span>
          <span className="block text-sm font-medium text-foreground">Autopay / debet otomatis</span>
          <span className="mt-0.5 block text-xs text-muted-foreground">
            Tandai kalau tagihan terbayar otomatis setiap periode.
          </span>
        </span>
        <Switch checked={values.autopay} onCheckedChange={(checked) => onChange('autopay', checked)} />
      </label>

      <FormField label="Catatan (opsional)">
        <textarea
          name="notes"
          rows={2}
          value={values.notes}
          onChange={(e) => onChange('notes', e.target.value)}
          placeholder="ID pelanggan, nomor polis, atau detail paket..."
          className={cn(FIELD_CLASS, 'h-auto py-2.5')}
        />
      </FormField>

      {/* How the bill will look in the list */}
      <div className="flex items-center gap-3 border-t border-border pt-4">
        <ProviderLogo
          provider={values.provider || values.name}
          label={values.name || values.provider || 'Tagihan'}
          size="md"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">{values.name.trim() || 'Nama tagihan'}</p>
          <p className="truncate text-xs text-muted-foreground">
            {BILL_TYPE_META[values.bill_type].label} · {BILL_CYCLE_LABELS[values.cycle]}
          </p>
        </div>
        <p className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
          {formatRupiah(Number(values.amountDigits) || 0)}
        </p>
      </div>
    </div>
  )
}
