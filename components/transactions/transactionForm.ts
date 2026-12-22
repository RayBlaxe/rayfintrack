import type { FlowType, TransactionDraft } from '@/types'
import { MAX_TRANSACTION_AMOUNT } from '@/lib/constants'

export interface TransactionFormValues {
  flowType: FlowType
  /** Raw digits, e.g. "50000". */
  amount: string
  category: string
  subcategory: string
  sourceAccount: string
  destinationAccount: string
  /** YYYY-MM-DD */
  transactionDate: string
  merchantName: string
  description: string
}

export type TransactionFormErrors = Partial<
  Record<'amount' | 'sourceAccount' | 'destinationAccount' | 'transactionDate', string>
>

export const FUTURE_DATE_ERROR = 'Tanggal tidak boleh di masa depan.'

export function getTodayDateString(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** Field errors for a transaction form; an empty object means it can be saved. */
export function validateTransactionForm(
  values: TransactionFormValues,
  walletNames: string[],
  today: string = getTodayDateString()
): TransactionFormErrors {
  const errors: TransactionFormErrors = {}

  const amount = Number(values.amount)
  if (isNaN(amount) || amount <= 0) {
    errors.amount = 'Nominal harus berupa angka lebih dari 0'
  } else if (amount > MAX_TRANSACTION_AMOUNT) {
    errors.amount = 'Nominal terlalu besar. Maksimal Rp 9.999.999.999.999.'
  }

  if (walletNames.length === 0) {
    errors.sourceAccount = 'Belum ada rekening di dompet kamu. Tambahkan dompet dulu di halaman Dompet.'
  } else if (!walletNames.includes(values.sourceAccount)) {
    errors.sourceAccount = 'Rekening sumber tidak valid. Pilih salah satu dompet kamu.'
  }

  if (values.flowType === 'TRANSFER_INTERNAL' && walletNames.length > 0) {
    if (!values.destinationAccount) {
      errors.destinationAccount = 'Akun tujuan transfer wajib dipilih'
    } else if (values.destinationAccount === values.sourceAccount) {
      errors.destinationAccount = 'Akun sumber dan akun tujuan transfer tidak boleh sama'
    } else if (!walletNames.includes(values.destinationAccount)) {
      errors.destinationAccount = 'Rekening tujuan tidak valid. Pilih salah satu dompet kamu.'
    }
  }

  if (!values.transactionDate) {
    errors.transactionDate = 'Tanggal wajib diisi.'
  } else if (values.transactionDate > today) {
    errors.transactionDate = FUTURE_DATE_ERROR
  }

  return errors
}

/** Columns written for a transaction. An empty description falls back to merchant, then category. */
export function toTransactionPayload(values: TransactionFormValues): TransactionDraft {
  const merchantName = values.merchantName.trim()
  return {
    flow_type: values.flowType,
    amount: Number(values.amount),
    category: values.category,
    subcategory: values.subcategory.trim() || null,
    source_account: values.sourceAccount,
    destination_account:
      values.flowType === 'TRANSFER_INTERNAL' && values.destinationAccount ? values.destinationAccount : null,
    transaction_date: values.transactionDate,
    merchant_name: merchantName || null,
    description: values.description.trim() || merchantName || values.category,
  }
}

/** Removes the errors of fields that were just edited. */
export function clearEditedErrors(
  errors: TransactionFormErrors,
  patch: Partial<TransactionFormValues>
): TransactionFormErrors {
  const next = { ...errors }
  if ('amount' in patch) delete next.amount
  if ('transactionDate' in patch) delete next.transactionDate
  if ('sourceAccount' in patch || 'destinationAccount' in patch || 'flowType' in patch) {
    delete next.sourceAccount
    delete next.destinationAccount
  }
  return next
}

/** Moves focus to the first invalid control once the errors have rendered. */
export function focusFirstInvalid(container: HTMLElement | null) {
  requestAnimationFrame(() => {
    container?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  })
}
