'use client'

import React, { useEffect, useId } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import { Account, BillCycle, BillStatus, BillType } from '@/types'
import {
  ACCOUNT_LABELS,
  BILL_CYCLE_LABELS,
  BILL_TYPE_META,
} from '@/lib/constants'
import { formatRupiah } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { Switch } from '@/components/ui/switch'
import { ProviderLogo } from './ProviderLogo'
import {
  BILL_STATUS_OPTIONS,
  extractAmountDigits,
  formatAmountDigits,
  PROVIDER_PRESET_OPTIONS,
} from './billFormHelpers'

export interface BillFormValues {
  name: string
  provider: string
  bill_type: BillType
  amountDigits: string
  cycle: BillCycle
  due_date: string
  reminder_days_before: string
  autopay: boolean
  source_account: string
  status: BillStatus
  notes: string
}

interface BillModalShellProps {
  open: boolean
  onClose: () => void
  titleId: string
  maxWidthClass?: string
  children: React.ReactNode
}

export function BillModalShell({
  open,
  onClose,
  titleId,
  maxWidthClass = 'max-w-lg',
  children,
}: BillModalShellProps) {
  useEffect(() => {
    if (!open) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/60 backdrop-blur-xs"
            onClick={onClose}
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 16 }}
            className={cn(
              'relative w-full bg-white dark:bg-[#111827] rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6 z-10 space-y-5 max-h-[90vh] overflow-y-auto overscroll-contain',
              maxWidthClass
            )}
          >
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}

interface BillFormFieldsProps {
  values: BillFormValues
  accounts: Account[]
  showStatus?: boolean
  error: string
  onChange: <K extends keyof BillFormValues>(key: K, value: BillFormValues[K]) => void
  onCycleChange?: (cycle: BillCycle) => void
  onClearError: () => void
}

export function BillFormFields({
  values,
  accounts,
  showStatus = false,
  error,
  onChange,
  onCycleChange,
  onClearError,
}: BillFormFieldsProps) {
  const uid = useId()
  const nameId = `${uid}-name`
  const providerSelectId = `${uid}-provider-preset`
  const providerInputId = `${uid}-provider`
  const amountId = `${uid}-amount`
  const cycleId = `${uid}-cycle`
  const dueDateId = `${uid}-due-date`
  const reminderId = `${uid}-reminder`
  const accountId = `${uid}-account`
  const autopayId = `${uid}-autopay`
  const notesId = `${uid}-notes`
  const errorId = `${uid}-error`

  const numericAmount = Number(values.amountDigits) || 0
  const formattedAmount = formatAmountDigits(values.amountDigits)
  const typeMeta = BILL_TYPE_META[values.bill_type]
  const isCreditCard = values.bill_type === 'CREDIT_CARD'

  const matchedPreset = PROVIDER_PRESET_OPTIONS.find(
    (p) => p.toLowerCase() === values.provider.trim().toLowerCase()
  )

  const hasMissingAccount =
    Boolean(values.source_account) &&
    !accounts.some((a) => a.account_name === values.source_account)

  return (
    <div className="space-y-4">
      {/* Live Preview Card */}
      <div className="p-3.5 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <ProviderLogo
            provider={values.provider || values.name}
            label={values.name || values.provider || 'Tagihan'}
            size="md"
          />
          <div className="min-w-0">
            <span
              className={cn(
                'inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border',
                typeMeta.tint
              )}
            >
              <span aria-hidden="true">{typeMeta.icon}</span>
              <span>{typeMeta.label}</span>
            </span>
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-1 truncate">
              {values.name.trim() || 'Nama tagihan'}
            </p>
          </div>
        </div>
        <div className="text-right shrink-0">
          <p className="text-[10px] text-slate-400 font-medium">
            {isCreditCard ? 'Tagihan' : BILL_CYCLE_LABELS[values.cycle]}
          </p>
          <p
            className={cn(
              'text-sm font-mono tabular-nums font-black',
              isCreditCard
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-slate-900 dark:text-slate-100'
            )}
          >
            {formatRupiah(numericAmount)}
          </p>
        </div>
      </div>

      {/* Nama Tagihan */}
      <div className="space-y-1.5">
        <label
          htmlFor={nameId}
          className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
        >
          Nama Tagihan <span className="text-rose-500">*</span>
        </label>
        <input
          id={nameId}
          name="name"
          type="text"
          required
          autoFocus
          value={values.name}
          onChange={(e) => {
            onChange('name', e.target.value)
            if (error) onClearError()
          }}
          placeholder="Contoh: Listrik Rumah, Netflix Keluarga"
          aria-invalid={Boolean(error && !values.name.trim())}
          className="w-full h-11 px-3.5 bg-slate-50 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30 focus:border-emerald-600"
        />
      </div>

      {/* Penyedia (Preset Select + Free Text) */}
      <div className="space-y-1.5">
        <label
          htmlFor={providerInputId}
          className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
        >
          Penyedia / Provider <span className="text-rose-500">*</span>
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <select
            id={providerSelectId}
            aria-label="Pilih preset penyedia"
            value={matchedPreset ?? ''}
            onChange={(e) => {
              if (e.target.value) {
                onChange('provider', e.target.value)
                if (error) onClearError()
              }
            }}
            className="w-full h-11 px-3 bg-slate-50 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30 focus:border-emerald-600"
          >
            <option value="">Pilih preset penyedia...</option>
            {PROVIDER_PRESET_OPTIONS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <input
            id={providerInputId}
            name="provider"
            type="text"
            required
            value={values.provider}
            onChange={(e) => {
              onChange('provider', e.target.value)
              if (error) onClearError()
            }}
            placeholder="Atau ketik penyedia (mis. Biznet)"
            aria-invalid={Boolean(error && !values.provider.trim())}
            className="w-full h-11 px-3.5 bg-slate-50 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30 focus:border-emerald-600"
          />
        </div>
      </div>

      {/* Jenis Tagihan (Segmented Chips) */}
      <div className="space-y-1.5">
        <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
          Jenis Tagihan
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {(Object.entries(BILL_TYPE_META) as [BillType, (typeof BILL_TYPE_META)[BillType]][]).map(
            ([key, meta]) => {
              const active = values.bill_type === key
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChange('bill_type', key)}
                  className={cn(
                    'flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs transition-all border text-left',
                    active
                      ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 font-bold shadow-xs'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                  )}
                >
                  <span aria-hidden="true" className="shrink-0">
                    {meta.icon}
                  </span>
                  <span className="truncate text-[11px]">{meta.label}</span>
                </button>
              )
            }
          )}
        </div>
      </div>

      {/* Nominal (Thousand-separated) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={amountId}
            className="text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            {isCreditCard ? 'Total Tagihan (Rp)' : 'Nominal Tagihan (Rp)'}{' '}
            <span className="text-rose-500">*</span>
          </label>
          {numericAmount > 0 && (
            <span className="text-xs font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatRupiah(numericAmount)}
            </span>
          )}
        </div>
        <div className="relative">
          <span
            aria-hidden="true"
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 dark:text-slate-500"
          >
            Rp
          </span>
          <input
            id={amountId}
            name="amount"
            type="text"
            inputMode="numeric"
            required
            value={formattedAmount}
            onChange={(e) => {
              onChange('amountDigits', extractAmountDigits(e.target.value))
              if (error) onClearError()
            }}
            placeholder="150.000"
            aria-invalid={Boolean(error && numericAmount <= 0)}
            className="w-full h-11 pl-10 pr-3.5 bg-slate-50 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 rounded-xl text-sm font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30 focus:border-emerald-600"
          />
        </div>
      </div>

      {/* Cycle & Due Date */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label
            htmlFor={cycleId}
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            Siklus Pembayaran
          </label>
          <select
            id={cycleId}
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
            className="w-full h-11 px-3 bg-slate-50 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30 focus:border-emerald-600"
          >
            {(Object.entries(BILL_CYCLE_LABELS) as [BillCycle, string][]).map(
              ([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              )
            )}
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={dueDateId}
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            Jatuh Tempo Berikutnya <span className="text-rose-500">*</span>
          </label>
          <input
            id={dueDateId}
            name="due_date"
            type="date"
            required
            value={values.due_date}
            onChange={(e) => {
              onChange('due_date', e.target.value)
              if (error) onClearError()
            }}
            className="w-full h-11 px-3 bg-slate-50 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30 focus:border-emerald-600"
          />
        </div>
      </div>

      {/* Reminder & Source Account */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label
            htmlFor={reminderId}
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            Pengingat (Hari Sebelum)
          </label>
          <input
            id={reminderId}
            name="reminder_days_before"
            type="number"
            min="0"
            max="60"
            value={values.reminder_days_before}
            onChange={(e) => onChange('reminder_days_before', e.target.value)}
            className="w-full h-11 px-3.5 bg-slate-50 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30 focus:border-emerald-600"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={accountId}
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            Rekening Sumber
          </label>
          <select
            id={accountId}
            name="source_account"
            value={values.source_account}
            onChange={(e) => onChange('source_account', e.target.value)}
            className="w-full h-11 px-3 bg-slate-50 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30 focus:border-emerald-600"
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
        </div>
      </div>

      {/* Autopay Toggle */}
      <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 flex items-center justify-between gap-3">
        <div>
          <label
            htmlFor={autopayId}
            className="text-xs font-bold text-slate-900 dark:text-slate-100 cursor-pointer"
          >
            Autopay / Debet Otomatis
          </label>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Tandai jika tagihan terbayar otomatis setiap periode
          </p>
        </div>
        <Switch
          id={autopayId}
          checked={values.autopay}
          onCheckedChange={(checked) => onChange('autopay', checked)}
          className="data-[state=unchecked]:bg-slate-300 dark:data-[state=unchecked]:bg-slate-700 data-[state=checked]:bg-emerald-500"
        />
      </div>

      {/* Status selector (Edit mode) */}
      {showStatus && (
        <div className="space-y-1.5">
          <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Status Tagihan
          </span>
          <div className="grid grid-cols-3 gap-2">
            {BILL_STATUS_OPTIONS.map((opt) => {
              const active = values.status === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChange('status', opt.value)}
                  className={cn(
                    'py-2 px-3 rounded-xl text-xs font-semibold border transition-all',
                    active
                      ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-bold'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
                  )}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Notes */}
      <div className="space-y-1.5">
        <label
          htmlFor={notesId}
          className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
        >
          Catatan (Opsional)
        </label>
        <textarea
          id={notesId}
          name="notes"
          rows={2}
          value={values.notes}
          onChange={(e) => onChange('notes', e.target.value)}
          placeholder="ID pelanggan, nomor polis, atau detail paket..."
          className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30 focus:border-emerald-600"
        />
      </div>

      {error && (
        <p
          id={errorId}
          role="alert"
          className="text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 rounded-xl px-3 py-2"
        >
          {error}
        </p>
      )}
    </div>
  )
}

export function ModalCloseButton({ onClose }: { onClose: () => void }) {
  return (
    <button
      type="button"
      onClick={onClose}
      aria-label="Tutup modal"
      className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
    >
      <X className="h-5 w-5" aria-hidden="true" />
    </button>
  )
}
