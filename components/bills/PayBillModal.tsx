'use client'

import React, { useEffect, useId, useMemo, useRef, useState } from 'react'
import { CheckCircle2, Loader2 } from 'lucide-react'
import { BillWithMeta } from '@/types'
import { ACCOUNT_LABELS, CREDIT_CARD_ACCOUNTS } from '@/lib/constants'
import { formatRupiah } from '@/lib/formatters'
import { markBillPaid } from '@/lib/queries'
import { triggerRefresh } from '@/lib/realtimeEvents'
import { useAccounts } from '@/hooks/useAccounts'
import { useCategories } from '@/hooks/useCategories'
import { Switch } from '@/components/ui/switch'
import { BillModalShell, ModalCloseButton } from './BillFormFields'
import { ProviderLogo } from './ProviderLogo'
import {
  extractAmountDigits,
  formatAmountDigits,
  getTodayJakartaDateString,
  numberToAmountDigits,
} from './billFormHelpers'

interface PayBillModalProps {
  bill: BillWithMeta | null
  open: boolean
  onClose: () => void
  onPaid: () => void
}

export function PayBillModal({
  bill,
  open,
  onClose,
  onPaid,
}: PayBillModalProps) {
  const uid = useId()
  const titleId = `${uid}-title`
  const amountId = `${uid}-amount`
  const dateId = `${uid}-date`
  const accountId = `${uid}-account`
  const categoryId = `${uid}-category`
  const createTxId = `${uid}-create-tx`

  const { accounts } = useAccounts()
  const { categories } = useCategories()

  const [amountDigits, setAmountDigits] = useState('')
  const [paymentDate, setPaymentDate] = useState(getTodayJakartaDateString())
  const [sourceAccount, setSourceAccount] = useState('')
  const [accountTouched, setAccountTouched] = useState(false)
  const [category, setCategory] = useState('Tagihan')
  const [createTransaction, setCreateTransaction] = useState(true)
  const [loading, setLoading] = useState(false)
  const [succeeded, setSucceeded] = useState(false)
  const [error, setError] = useState('')
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const liquidAccounts = useMemo(
    () => accounts.filter((a) => !CREDIT_CARD_ACCOUNTS.includes(a.account_name)),
    [accounts]
  )

  const defaultAccountForBill = useMemo(() => {
    if (!bill) return ''
    if (bill.source_account) return bill.source_account
    return (
      liquidAccounts[0]?.account_name ??
      accounts[0]?.account_name ??
      'OTHER'
    )
  }, [bill, liquidAccounts, accounts])

  const categoryOptions = useMemo(() => {
    const topCategories = categories.filter((c) => !c.parent_category)
    const names = new Set(topCategories.map((c) => c.name))
    const extras: { name: string; emoji: string }[] = []
    if (!names.has('Tagihan')) extras.push({ name: 'Tagihan', emoji: '🧾' })
    if (!names.has('Langganan')) extras.push({ name: 'Langganan', emoji: '🎬' })
    return [
      ...extras,
      ...topCategories.map((c) => ({ name: c.name, emoji: c.emoji })),
    ]
  }, [categories])

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (open && bill) {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current)
        closeTimerRef.current = null
      }
      setAmountDigits(numberToAmountDigits(bill.amount))
      setPaymentDate(getTodayJakartaDateString())
      setSourceAccount(defaultAccountForBill)
      setAccountTouched(false)
      setCategory(bill.bill_type === 'SUBSCRIPTION' ? 'Langganan' : 'Tagihan')
      setCreateTransaction(true)
      setSucceeded(false)
      setError('')
    }
  }, [open, bill]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (open && bill && !accountTouched && !bill.source_account && defaultAccountForBill) {
      setSourceAccount(defaultAccountForBill)
    }
  }, [open, bill, accountTouched, defaultAccountForBill])

  if (!bill) return null

  const numericAmount = Number(amountDigits) || 0
  const formattedAmount = formatAmountDigits(amountDigits)

  const hasMissingAccount =
    Boolean(sourceAccount) &&
    sourceAccount !== 'OTHER' &&
    !accounts.some((a) => a.account_name === sourceAccount)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!bill || succeeded) return

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Nominal pembayaran harus lebih dari 0')
      return
    }
    if (!paymentDate) {
      setError('Tanggal pembayaran wajib diisi')
      return
    }

    const todayStr = getTodayJakartaDateString()
    const paidAt =
      paymentDate === todayStr
        ? new Date()
        : new Date(`${paymentDate}T12:00:00`)

    setLoading(true)
    setError('')
    try {
      await markBillPaid(bill, {
        paidAt,
        amount: numericAmount,
        createTransaction,
        sourceAccount: sourceAccount || undefined,
        category,
      })
      triggerRefresh()
      onPaid()
      setSucceeded(true)
      closeTimerRef.current = setTimeout(() => {
        onClose()
      }, 650)
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Gagal mencatat pembayaran tagihan'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <BillModalShell
      open={open}
      onClose={onClose}
      titleId={titleId}
      maxWidthClass="max-w-md"
    >
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3 min-w-0">
          <ProviderLogo provider={bill.provider} label={bill.name} size="md" />
          <div className="min-w-0">
            <h2
              id={titleId}
              className="text-base font-bold text-slate-900 dark:text-slate-100 truncate"
            >
              Bayar Tagihan
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {bill.name} • {bill.provider}
            </p>
          </div>
        </div>
        <ModalCloseButton onClose={onClose} />
      </div>

      {succeeded ? (
        <div
          role="status"
          aria-live="polite"
          className="py-8 flex flex-col items-center text-center gap-3"
        >
          <div className="h-14 w-14 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
          </div>
          <div>
            <p className="text-base font-bold text-slate-900 dark:text-slate-100">
              Pembayaran Tercatat!
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono">
              {formatRupiah(numericAmount)} • {bill.name}
            </p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Amount */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor={amountId}
                className="text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Nominal Pembayaran (Rp) <span className="text-rose-500">*</span>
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
                autoFocus
                value={formattedAmount}
                onChange={(e) => {
                  setAmountDigits(extractAmountDigits(e.target.value))
                  if (error) setError('')
                }}
                placeholder="150.000"
                className="w-full h-11 pl-10 pr-3.5 bg-slate-50 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 rounded-xl text-sm font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30 focus:border-emerald-600"
              />
            </div>
          </div>

          {/* Payment Date */}
          <div className="space-y-1.5">
            <label
              htmlFor={dateId}
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Tanggal Pembayaran <span className="text-rose-500">*</span>
            </label>
            <input
              id={dateId}
              name="payment_date"
              type="date"
              required
              value={paymentDate}
              onChange={(e) => {
                setPaymentDate(e.target.value)
                if (error) setError('')
              }}
              className="w-full h-11 px-3.5 bg-slate-50 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30 focus:border-emerald-600"
            />
          </div>

          {/* Source Account & Category */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                value={sourceAccount}
                disabled={!createTransaction}
                onChange={(e) => {
                  setSourceAccount(e.target.value)
                  setAccountTouched(true)
                }}
                className="w-full h-11 px-3 bg-slate-50 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30 focus:border-emerald-600 disabled:opacity-50"
              >
                {hasMissingAccount && (
                  <option value={sourceAccount}>
                    {ACCOUNT_LABELS[sourceAccount] ?? sourceAccount}
                  </option>
                )}
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.account_name}>
                    {ACCOUNT_LABELS[acc.account_name] ?? acc.account_name} (
                    {formatRupiah(acc.current_balance)})
                  </option>
                ))}
                {accounts.length === 0 && !hasMissingAccount && (
                  <option value="OTHER">Lainnya</option>
                )}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor={categoryId}
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Kategori Transaksi
              </label>
              <select
                id={categoryId}
                name="category"
                value={category}
                disabled={!createTransaction}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-11 px-3 bg-slate-50 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30 focus:border-emerald-600 disabled:opacity-50"
              >
                {categoryOptions.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.emoji} {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Create Transaction Switch */}
          <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 flex items-center justify-between gap-3">
            <div>
              <label
                htmlFor={createTxId}
                className="text-xs font-bold text-slate-900 dark:text-slate-100 cursor-pointer"
              >
                Catat sebagai transaksi
              </label>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Saldo akun otomatis berkurang
              </p>
            </div>
            <Switch
              id={createTxId}
              checked={createTransaction}
              onCheckedChange={setCreateTransaction}
              className="data-[state=unchecked]:bg-slate-300 dark:data-[state=unchecked]:bg-slate-700 data-[state=checked]:bg-emerald-500"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 rounded-xl px-3 py-2"
            >
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 h-11 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 sm:flex-none px-5 h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-all disabled:opacity-50 active:scale-[0.98]"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{loading ? 'Memproses...' : 'Konfirmasi Bayar'}</span>
            </button>
          </div>
        </form>
      )}
    </BillModalShell>
  )
}
