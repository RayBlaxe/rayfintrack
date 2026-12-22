'use client'
import { useState, useEffect, useRef, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Link from 'next/link'
import { Camera, Image as ImageIcon, Loader2, RefreshCw, CheckCircle2, AlertTriangle } from 'lucide-react'
import { ScanResult, AccountName } from '@/types'
import { ACCOUNT_LABELS, CATEGORY_EMOJI, MAX_TRANSACTION_AMOUNT } from '@/lib/constants'
import { insertClientTransaction } from '@/lib/queries'
import { triggerRefresh } from '@/lib/realtimeEvents'
import { isCategoryAllowedForFlow } from '@/lib/categoryBuckets'
import { useCategories } from '@/hooks/useCategories'
import { useAccounts } from '@/hooks/useAccounts'
import { PageHeader } from '@/components/shared/PageHeader'
import { ErrorBanner } from '@/components/shared/StateFeedback'
import { Button } from '@/components/ui/button'

const LABEL_CLASS = 'mb-1.5 block text-sm font-medium text-foreground'
/** Text size and horizontal padding are set per field. */
const FIELD_CLASS =
  'h-11 w-full rounded-lg border border-input bg-card pr-3 text-foreground placeholder:text-muted-foreground disabled:opacity-60'

const CONFIDENCE_META: Record<string, { label: string; className: string }> = {
  HIGH: { label: 'Keyakinan tinggi', className: 'text-income' },
  MEDIUM: { label: 'Keyakinan sedang', className: 'text-warning' },
  LOW: { label: 'Keyakinan rendah', className: 'text-expense' },
}

function getTodayWib(): string {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' })
}

function formatNumberWithSeparators(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return ''
  return new Intl.NumberFormat('id-ID').format(Math.round(value))
}

export default function ScannerPage() {
  const cameraInputRef = useRef<HTMLInputElement>(null)
  const galleryInputRef = useRef<HTMLInputElement>(null)
  const lastPickerRef = useRef<'camera' | 'gallery'>('gallery')

  const { categories, emojiMap } = useCategories()
  const { accounts } = useAccounts()

  const [preview, setPreview] = useState<string | null>(null)
  const [scanning, setScanning] = useState(false)
  const [result, setResult] = useState<ScanResult | null>(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  // Editable form state populated from OCR result
  const [merchantName, setMerchantName] = useState('')
  const [amount, setAmount] = useState<number>(0)
  const [category, setCategory] = useState('Lainnya')
  const [sourceAccount, setSourceAccount] = useState('')
  const [transactionDate, setTransactionDate] = useState<string>(getTodayWib)
  const [description, setDescription] = useState('')

  const topCategories = useMemo(
    () => categories.filter((c) => !c.parent_category),
    [categories]
  )

  // Receipt scans always save as EXPENSE — never offer income/transfer categories.
  const expenseCategories = useMemo(
    () => topCategories.filter((c) => isCategoryAllowedForFlow(c.name, 'EXPENSE')),
    [topCategories]
  )

  // Only the user's real wallets — no hardcoded preset account list.
  const accountOptions = useMemo(
    () => accounts.map((a) => a.account_name as string),
    [accounts]
  )

  // Keep the selected wallet valid once accounts finish loading.
  useEffect(() => {
    if (accountOptions.length === 0) return
    if (!sourceAccount || !accountOptions.includes(sourceAccount)) {
      setSourceAccount(accountOptions[0])
    }
  }, [accountOptions, sourceAccount])

  const hasCurrentCategory = useMemo(
    () => expenseCategories.some((c) => c.name === category),
    [expenseCategories, category]
  )

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const url = URL.createObjectURL(file)
    setPreview(url)
    setResult(null)
    setSaved(false)
    setError('')
    scanFile(file)
  }

  async function scanFile(file: File) {
    setScanning(true)
    setError('')
    try {
      const fd = new FormData()
      fd.append('image', file)
      const res = await fetch('/api/scan-receipt', { method: 'POST', body: fd })

      // The API can fail with a non-JSON body (proxy/HTML error page) — never
      // let res.json() throw a cryptic "Unexpected token" at the user.
      let data: any = null
      try {
        data = await res.json()
      } catch {
        data = null
      }

      if (!res.ok || !data || typeof data !== 'object' || Array.isArray(data)) {
        const fallback =
          res.status === 413
            ? 'Ukuran gambar terlalu besar. Maksimal 5MB.'
            : res.status === 401
              ? 'Sesi kamu berakhir. Silakan masuk lagi lalu coba scan ulang.'
              : 'Gagal memproses gambar. Pastikan foto struk jelas dan coba lagi.'
        setError(data && typeof data.error === 'string' ? data.error : fallback)
        return
      }
      if (typeof data.error === 'string' && data.error) {
        setError(
          data.error === 'Bukan struk yang valid'
            ? 'Gambar ini sepertinya bukan struk/nota. Coba foto struk dengan jelas.'
            : data.error
        )
        return
      }

      const scanned = data as Partial<ScanResult>
      const parsedAmount = Number(scanned.amount)
      const confidence =
        scanned.confidence === 'HIGH' || scanned.confidence === 'MEDIUM' || scanned.confidence === 'LOW'
          ? scanned.confidence
          : 'LOW'
      const categoryNames = expenseCategories.map((c) => c.name)
      const scannedCategory =
        typeof scanned.category === 'string' && categoryNames.includes(scanned.category)
          ? scanned.category
          : 'Lainnya'
      const scannedDate =
        typeof scanned.transaction_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(scanned.transaction_date)
          ? scanned.transaction_date.slice(0, 10)
          : getTodayWib()

      setResult({
        merchant_name: typeof scanned.merchant_name === 'string' ? scanned.merchant_name : null,
        amount: Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : 0,
        category: scannedCategory,
        transaction_date: scannedDate > getTodayWib() ? getTodayWib() : scannedDate,
        description: typeof scanned.description === 'string' ? scanned.description : '',
        source_account: scanned.source_account,
        confidence,
      } as ScanResult)
      setMerchantName(typeof scanned.merchant_name === 'string' ? scanned.merchant_name : '')
      setAmount(Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : 0)
      setCategory(scannedCategory)
      const walletNames = accounts.map((a) => a.account_name as string)
      setSourceAccount(
        scanned.source_account && walletNames.includes(scanned.source_account)
          ? scanned.source_account
          : (walletNames[0] || '')
      )
      setTransactionDate(scannedDate > getTodayWib() ? getTodayWib() : scannedDate)
      setDescription(
        typeof scanned.description === 'string' && scanned.description
          ? scanned.description
          : (typeof scanned.merchant_name === 'string' ? scanned.merchant_name : '')
      )
    } catch (e) {
      setError('Gagal memproses gambar. Periksa koneksi kamu lalu coba lagi.')
    } finally {
      setScanning(false)
    }
  }

  function handleAmountChange(raw: string) {
    const digits = raw.replace(/\D/g, '').slice(0, 13)
    setAmount(digits ? Number(digits) : 0)
  }

  async function handleSave() {
    if (!result) return
    if (!amount || amount <= 0) {
      setError('Nominal belanja harus lebih dari 0')
      return
    }
    if (amount > MAX_TRANSACTION_AMOUNT) {
      setError('Nominal terlalu besar. Maksimal Rp 9.999.999.999.999.')
      return
    }
    if (!transactionDate) {
      setError('Tanggal transaksi wajib diisi')
      return
    }
    if (transactionDate > getTodayWib()) {
      setError('Tanggal transaksi tidak boleh di masa depan')
      return
    }
    if (accounts.length === 0) {
      setError('Belum ada rekening di dompet kamu. Tambahkan dompet dulu di halaman Dompet.')
      return
    }
    if (!sourceAccount || !accountOptions.includes(sourceAccount)) {
      setError('Rekening sumber tidak valid. Pilih salah satu dompet kamu.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await insertClientTransaction({
        description: description.trim() || merchantName.trim() || 'Transaksi dari scan',
        amount,
        category: category || 'Lainnya',
        source_account: sourceAccount as AccountName,
        flow_type: 'EXPENSE',
        transaction_date: transactionDate,
        merchant_name: merchantName.trim() || null,
      })
      triggerRefresh()
      setSaved(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal menyimpan')
    } finally {
      setSaving(false)
    }
  }

  function reset() {
    setPreview(null)
    setResult(null)
    setSaved(false)
    setError('')
    setMerchantName('')
    setAmount(0)
    setCategory('Lainnya')
    setSourceAccount(accountOptions[0] || '')
    setTransactionDate(getTodayWib())
    setDescription('')
    if (cameraInputRef.current) cameraInputRef.current.value = ''
    if (galleryInputRef.current) galleryInputRef.current.value = ''
  }

  function handleRetakePhoto() {
    reset()
    const target =
      lastPickerRef.current === 'camera' ? cameraInputRef.current : galleryInputRef.current
    target?.click()
  }

  const confidence = CONFIDENCE_META[result?.confidence ?? 'LOW'] ?? CONFIDENCE_META.LOW

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Scan struk" description="Foto langsung atau pilih dari galeri" />

      {/* Camera input (direct camera capture) */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Gallery input (opens photo library / file browser) */}
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Preview + scan area */}
      {!preview ? (
        <div className="flex aspect-[4/3] max-h-96 w-full flex-col items-center justify-center gap-4 rounded-xl border border-dashed border-input bg-card p-6 text-center">
          <Camera className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
          <div>
            <p className="text-base font-semibold text-foreground">Belum ada foto struk</p>
            <p className="mt-1 text-sm text-muted-foreground">Pastikan total belanja terbaca jelas</p>
          </div>

          <div className="mt-2 grid w-full max-w-xs grid-cols-2 gap-3">
            <Button
              type="button"
              onClick={() => {
                lastPickerRef.current = 'camera'
                cameraInputRef.current?.click()
              }}
              className="h-11 rounded-lg shadow-none"
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              Ambil foto
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                lastPickerRef.current = 'gallery'
                galleryInputRef.current?.click()
              }}
              className="h-11 rounded-lg shadow-none"
            >
              <ImageIcon className="h-4 w-4" aria-hidden="true" />
              Galeri
            </Button>
          </div>
        </div>
      ) : (
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-border">
          <img src={preview} alt="Foto struk" className="h-full w-full object-cover" />
          <button
            type="button"
            onClick={reset}
            aria-label="Hapus foto dan mulai lagi"
            className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-surface-2"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          </button>
          {scanning && (
            <div
              role="status"
              className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/70 text-white"
            >
              <Loader2 className="h-8 w-8 animate-spin" aria-hidden="true" />
              <p className="text-base font-semibold">Menganalisis struk...</p>
            </div>
          )}
        </div>
      )}

      {error && <ErrorBanner title="Ada yang perlu diperbaiki" message={error} />}

      {/* Result */}
      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="overflow-hidden rounded-xl border border-border bg-card"
          >
            <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-4 md:px-5">
              <h2 className="text-base font-semibold text-foreground">Hasil analisis struk</h2>
              <span className={`text-xs font-semibold ${confidence.className}`}>{confidence.label}</span>
            </div>

            {result.confidence === 'LOW' && (
              <p className="flex items-start gap-2 px-4 pt-4 text-sm text-warning md:px-5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                Hasil scan kurang yakin, mohon periksa kembali sebelum menyimpan
              </p>
            )}

            <div className="space-y-4 px-4 py-4 md:px-5">
              {/* Total Belanja */}
              <div>
                <label htmlFor="scan-amount" className={LABEL_CLASS}>
                  Total belanja
                </label>
                <div className="relative flex items-center">
                  <span className="absolute left-3 text-sm font-semibold text-muted-foreground" aria-hidden="true">
                    Rp
                  </span>
                  <input
                    id="scan-amount"
                    type="text"
                    inputMode="numeric"
                    disabled={saving || saved}
                    value={formatNumberWithSeparators(amount)}
                    onChange={(e) => handleAmountChange(e.target.value)}
                    placeholder="0"
                    className={`${FIELD_CLASS} pl-10 text-lg font-semibold tabular-nums`}
                  />
                </div>
              </div>

              {/* Merchant / Toko */}
              <div>
                <label htmlFor="scan-merchant" className={LABEL_CLASS}>
                  Merchant / toko
                </label>
                <input
                  id="scan-merchant"
                  type="text"
                  disabled={saving || saved}
                  value={merchantName}
                  onChange={(e) => setMerchantName(e.target.value)}
                  placeholder="Nama toko / merchant"
                  className={`${FIELD_CLASS} px-3 text-base md:text-sm`}
                />
              </div>

              {/* Kategori & Tanggal */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="scan-category" className={LABEL_CLASS}>
                    Kategori
                  </label>
                  <select
                    id="scan-category"
                    disabled={saving || saved}
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className={`${FIELD_CLASS} px-3 text-base md:text-sm`}
                  >
                    {expenseCategories.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.emoji || emojiMap[c.name] || CATEGORY_EMOJI[c.name] || '📦'} {c.name}
                      </option>
                    ))}
                    {!hasCurrentCategory && category && (
                      <option value={category}>
                        {emojiMap[category] || CATEGORY_EMOJI[category] || '📦'} {category}
                      </option>
                    )}
                  </select>
                </div>

                <div>
                  <label htmlFor="scan-date" className={LABEL_CLASS}>
                    Tanggal
                  </label>
                  <input
                    id="scan-date"
                    type="date"
                    disabled={saving || saved}
                    max={getTodayWib()}
                    value={transactionDate}
                    onChange={(e) => setTransactionDate(e.target.value)}
                    className={`${FIELD_CLASS} px-3 text-base tabular-nums md:text-sm`}
                  />
                </div>
              </div>

              {/* Sumber Akun */}
              <div>
                <label htmlFor="scan-account" className={LABEL_CLASS}>
                  Sumber akun
                </label>
                {accountOptions.length === 0 && (
                  <p className="mb-2 text-sm text-warning">
                    Belum ada rekening. Tambahkan dulu di halaman{' '}
                    <Link href="/wallets" className="font-semibold underline underline-offset-2">
                      Dompet
                    </Link>{' '}
                    supaya transaksi tercatat ke saldo yang benar.
                  </p>
                )}
                <select
                  id="scan-account"
                  disabled={saving || saved || accountOptions.length === 0}
                  value={accountOptions.includes(sourceAccount) ? sourceAccount : ''}
                  onChange={(e) => setSourceAccount(e.target.value)}
                  className={`${FIELD_CLASS} px-3 text-base md:text-sm`}
                >
                  {accountOptions.length === 0 && <option value="">Belum ada rekening</option>}
                  {accountOptions.map((acc) => (
                    <option key={acc} value={acc}>
                      {ACCOUNT_LABELS[acc as AccountName] ?? acc}
                    </option>
                  ))}
                </select>
              </div>

              {/* Deskripsi */}
              <div>
                <label htmlFor="scan-description" className={LABEL_CLASS}>
                  Deskripsi
                </label>
                <input
                  id="scan-description"
                  type="text"
                  disabled={saving || saved}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Catatan transaksi..."
                  className={`${FIELD_CLASS} px-3 text-base md:text-sm`}
                />
              </div>
            </div>

            <div className="space-y-2 px-4 pb-4 md:px-5 md:pb-5">
              {saved ? (
                <p
                  role="status"
                  className="flex h-11 items-center justify-center gap-2 text-sm font-semibold text-income"
                >
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  Transaksi berhasil disimpan
                </p>
              ) : (
                <Button
                  type="button"
                  onClick={handleSave}
                  disabled={saving || accountOptions.length === 0}
                  className="h-11 w-full rounded-lg shadow-none"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  {saving ? 'Menyimpan...' : 'Simpan transaksi'}
                </Button>
              )}

              <Button
                type="button"
                variant="outline"
                onClick={handleRetakePhoto}
                disabled={saving}
                className="h-11 w-full rounded-lg shadow-none"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Ulangi foto
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
