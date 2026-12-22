'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Loader2 } from 'lucide-react'
import { BillWithMeta } from '@/types'
import { ACCOUNT_LABELS, MAX_TRANSACTION_AMOUNT, billDefaultTransactionCategory } from '@/lib/constants'
import { isDebtAccountName, resolveBillCardAccount } from '@/lib/bankThemes'
import { friendlyTransactionError } from '@/lib/errorMessages'
import { extractDigits, formatAmountInput, formatRupiah } from '@/lib/formatters'
import { markBillPaid } from '@/lib/queries'
import { isCategoryAllowedForFlow } from '@/lib/categoryBuckets'
import { triggerRefresh } from '@/lib/realtimeEvents'
import { cn } from '@/lib/utils'
import { useAccounts } from '@/hooks/useAccounts'
import { useCategories } from '@/hooks/useCategories'
import { FIELD_CLASS, FormDialog, FormError, FormField } from '@/components/shared/FormDialog'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { showToast } from '@/components/ui/toast'
import { getTodayJakartaDateString, numberToAmountDigits } from './billFormHelpers'

const FUTURE_DATE_ERROR = 'Tanggal pembayaran tidak boleh di masa depan.'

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
  const { accounts, loading: accountsLoading } = useAccounts()
  const { categories } = useCategories()

  const [amountDigits, setAmountDigits] = useState('')
  const [paymentDate, setPaymentDate] = useState(getTodayJakartaDateString())
  const [sourceAccount, setSourceAccount] = useState('')
  const [accountTouched, setAccountTouched] = useState(false)
  const [category, setCategory] = useState('Tagihan & Utilitas')
  const [createTransaction, setCreateTransaction] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const liquidAccounts = useMemo(
    () => accounts.filter((a) => !isDebtAccountName(a.account_name)),
    [accounts]
  )

  // Card / pay-later wallet this bill settles (null = untracked, stays an expense).
  const cardAccount = useMemo(
    () => (bill ? resolveBillCardAccount(bill, accounts) : null),
    [bill, accounts]
  )

  const defaultAccountForBill = useMemo(() => {
    if (!bill) return ''
    // A card can't pay its own bill, so ignore it as the default source.
    if (bill.source_account && bill.source_account !== cardAccount) return bill.source_account
    return (
      liquidAccounts[0]?.account_name ??
      accounts.find((a) => a.account_name !== cardAccount)?.account_name ??
      ''
    )
  }, [bill, cardAccount, liquidAccounts, accounts])

  // Only real, expense-eligible categories from the user's category list.
  const categoryOptions = useMemo(() => {
    return categories
      .filter((c) => !c.parent_category && isCategoryAllowedForFlow(c.name, 'EXPENSE'))
      .map((c) => ({ name: c.name, emoji: c.emoji }))
  }, [categories])

  const hasAccounts = accounts.length > 0

  useEffect(() => {
    if (open && bill) {
      setAmountDigits(numberToAmountDigits(bill.amount))
      setPaymentDate(getTodayJakartaDateString())
      setSourceAccount(defaultAccountForBill)
      setAccountTouched(false)
      setCategory(billDefaultTransactionCategory(bill.bill_type))
      setCreateTransaction(true)
      setError('')
    }
  }, [open, bill]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (open && !accountsLoading && accounts.length === 0) {
      // No wallet to debit — don't offer to create a ledger transaction.
      setSourceAccount('')
      setCreateTransaction(false)
    }
  }, [open, accountsLoading, accounts.length])

  useEffect(() => {
    const needsDefault = !bill?.source_account || bill.source_account === cardAccount
    if (open && bill && !accountTouched && needsDefault && defaultAccountForBill) {
      setSourceAccount(defaultAccountForBill)
    }
  }, [open, bill, cardAccount, accountTouched, defaultAccountForBill])

  if (!bill) return null

  const numericAmount = Number(amountDigits) || 0
  const todayDate = getTodayJakartaDateString()

  const hasMissingAccount =
    Boolean(sourceAccount) &&
    !accounts.some((a) => a.account_name === sourceAccount)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!bill) return

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Nominal pembayaran harus lebih dari 0')
      return
    }
    if (numericAmount > MAX_TRANSACTION_AMOUNT) {
      setError('Nominal terlalu besar. Maksimal Rp 9.999.999.999.999.')
      return
    }
    if (!paymentDate) {
      setError('Tanggal pembayaran wajib diisi')
      return
    }

    const todayStr = getTodayJakartaDateString()
    if (paymentDate > todayStr) {
      setError(FUTURE_DATE_ERROR)
      return
    }
    if (createTransaction) {
      if (!hasAccounts) {
        setError('Belum ada rekening di dompet kamu. Tambahkan dompet dulu atau matikan "Catat sebagai transaksi".')
        return
      }
      if (!sourceAccount || !accounts.some((a) => a.account_name === sourceAccount)) {
        setError('Rekening sumber tidak valid. Pilih salah satu dompet kamu.')
        return
      }
      if (sourceAccount === cardAccount) {
        setError('Rekening sumber tidak boleh sama dengan kartu yang dibayar. Pilih dompet lain.')
        return
      }
    }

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
      showToast(`Pembayaran ${bill.name} ${formatRupiah(numericAmount)} tercatat`)
      onClose()
    } catch (err) {
      setError(friendlyTransactionError(err, 'Gagal mencatat pembayaran tagihan'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      busy={loading}
      title="Bayar tagihan"
      description={bill.provider === bill.name ? bill.name : `${bill.name} · ${bill.provider}`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField label="Nominal pembayaran (Rp)">
          <input
            name="amount"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            required
            value={formatAmountInput(amountDigits)}
            onChange={(e) => {
              setAmountDigits(extractDigits(e.target.value).slice(0, 13))
              if (error) setError('')
            }}
            placeholder="150.000"
            className={cn(FIELD_CLASS, 'font-semibold tabular-nums')}
          />
        </FormField>

        <FormField
          label="Tanggal pembayaran"
          error={paymentDate > todayDate ? FUTURE_DATE_ERROR : undefined}
        >
          <input
            name="payment_date"
            type="date"
            required
            max={todayDate}
            value={paymentDate}
            onChange={(e) => {
              e.currentTarget.setCustomValidity('')
              setPaymentDate(e.target.value)
              if (error) setError('')
            }}
            onInvalid={(e) => {
              const el = e.currentTarget
              if (el.validity.rangeOverflow) {
                el.setCustomValidity(FUTURE_DATE_ERROR)
              } else if (el.validity.valueMissing) {
                el.setCustomValidity('Tanggal pembayaran wajib diisi.')
              } else {
                el.setCustomValidity('')
              }
            }}
            className={cn(FIELD_CLASS, 'tabular-nums')}
          />
        </FormField>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Rekening sumber">
            <select
              name="source_account"
              value={sourceAccount}
              disabled={!createTransaction}
              onChange={(e) => {
                setSourceAccount(e.target.value)
                setAccountTouched(true)
                if (error) setError('')
              }}
              className={FIELD_CLASS}
            >
              {hasMissingAccount && (
                <option value={sourceAccount}>
                  {ACCOUNT_LABELS[sourceAccount] ?? sourceAccount}
                </option>
              )}
              {!hasAccounts && <option value="">Belum ada rekening</option>}
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.account_name}>
                  {ACCOUNT_LABELS[acc.account_name] ?? acc.account_name} (
                  {formatRupiah(acc.current_balance)})
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Kategori transaksi">
            <select
              name="category"
              value={category}
              disabled={!createTransaction || Boolean(cardAccount)}
              onChange={(e) => setCategory(e.target.value)}
              className={FIELD_CLASS}
            >
              {categoryOptions.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.emoji} {c.name}
                </option>
              ))}
            </select>
          </FormField>
        </div>

        {!accountsLoading && !hasAccounts && (
          <div className="space-y-1 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm text-foreground">
            <p className="font-semibold">Belum ada rekening di dompet kamu.</p>
            <p>
              Pembayaran tetap tercatat, tapi transaksi tidak bisa dibuat otomatis.{' '}
              <Link href="/wallets" onClick={onClose} className="font-semibold underline underline-offset-2">
                Tambah dompet dulu
              </Link>
              .
            </p>
          </div>
        )}

        <label className="flex min-h-11 items-center justify-between gap-3 border-t border-border pt-4">
          <span>
            <span className="block text-sm font-medium text-foreground">Catat sebagai transaksi</span>
            <span className="mt-0.5 block text-xs text-muted-foreground">
              {!hasAccounts
                ? 'Butuh rekening dulu'
                : cardAccount
                  ? `Dicatat sebagai transfer ke ${ACCOUNT_LABELS[cardAccount] ?? cardAccount}, bukan pengeluaran baru`
                  : 'Saldo akun otomatis berkurang'}
            </span>
          </span>
          <Switch
            checked={createTransaction && hasAccounts}
            disabled={!hasAccounts}
            onCheckedChange={setCreateTransaction}
          />
        </label>

        <FormError message={error} />

        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={loading} className="h-11 rounded-lg">
            Batal
          </Button>
          <Button type="submit" disabled={loading} className="h-11 rounded-lg shadow-none">
            {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {loading ? 'Memproses...' : 'Konfirmasi bayar'}
          </Button>
        </div>
      </form>
    </FormDialog>
  )
}
