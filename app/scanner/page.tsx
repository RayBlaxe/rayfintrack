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

  const confidenceColor = result?.confidence === 'HIGH' ? '#CCFF00'
    : result?.confidence === 'MEDIUM' ? '#FFB547' : '#FF85A1'

  return (
    <div className="flex flex-col gap-5 pb-8">
      {/* Header */}
      <div className="px-5 pt-8 pb-2">
        <h1 className="text-slate-900 dark:text-slate-50 text-2xl font-black tracking-tight">Scan Struk</h1>
        <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">Foto kamera langsung atau upload dari galeri</p>
      </div>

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
      <div className="px-5">
        {!preview ? (
          <div className="space-y-4">
            <div className="w-full aspect-[4/3] rounded-3xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] flex flex-col items-center justify-center gap-4 p-6 text-center">
              <div className="h-16 w-16 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-center border border-emerald-200/50 dark:border-emerald-800/50">
                <Camera className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div>
                <p className="text-slate-900 dark:text-slate-100 font-bold text-base">Scan Struk Pembelian</p>
                <p className="text-slate-500 dark:text-slate-400 text-xs mt-1">Pilih ambil foto kamera langsung atau ambil dari galeri HP / file</p>
              </div>

              {/* Dual Action Buttons */}
              <div className="grid grid-cols-2 gap-3 w-full max-w-xs mt-2">
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  onClick={() => {
                    lastPickerRef.current = 'camera'
                    cameraInputRef.current?.click()
                  }}
                  className="flex items-center justify-center gap-2 py-3 px-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition-colors"
                >
                  <Camera className="h-4 w-4" />
                  <span>Ambil Foto</span>
                </motion.button>

                <motion.button
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  onClick={() => {
                    lastPickerRef.current = 'gallery'
                    galleryInputRef.current?.click()
                  }}
                  className="flex items-center justify-center gap-2 py-3 px-3 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 font-bold text-xs border border-slate-200 dark:border-slate-700 transition-colors"
                >
                  <ImageIcon className="h-4 w-4 text-emerald-500" />
                  <span>Pilih Galeri</span>
                </motion.button>
              </div>
            </div>
          </div>
        ) : (
          <div className="relative w-full aspect-[4/3] rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800">
            <img src={preview} alt="Preview" className="w-full h-full object-cover" />
            <button
              onClick={reset}
              className="absolute top-3 right-3 h-9 w-9 rounded-full bg-slate-900/80 hover:bg-slate-900 text-white flex items-center justify-center transition-colors shadow-lg"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
            {scanning && (
              <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-xs flex flex-col items-center justify-center gap-3">
                <Loader2 className="h-10 w-10 text-emerald-400 animate-spin" />
                <p className="text-white font-bold text-base">Menganalisis struk...</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="mx-5 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40 rounded-2xl p-4">
          <p className="text-rose-700 dark:text-rose-400 text-sm font-medium">⚠️ {error}</p>
        </div>
      )}

      {/* Result */}
      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mx-5 bg-white dark:bg-[#111827] rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
              <h2 className="text-slate-900 dark:text-slate-100 font-bold">Hasil Analisis Struk</h2>
              <span
                className="text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider"
                style={{ color: confidenceColor, backgroundColor: `${confidenceColor}20` }}
              >
                {result.confidence || 'LOW'} CONFIDENCE
              </span>
            </div>

            {result.confidence === 'LOW' && (
              <div className="mx-5 mt-4 flex items-start gap-2.5 rounded-2xl border border-amber-300/80 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/30 px-3.5 py-3">
                <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <p className="text-xs font-medium text-amber-800 dark:text-amber-300">
                  Hasil scan kurang yakin, mohon periksa kembali sebelum menyimpan
                </p>
              </div>
            )}

            <div className="px-5 py-4 space-y-3.5">
              {/* Total Belanja */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Total Belanja
                </label>
                <div className="relative flex items-center">
                  <span className="absolute left-3.5 text-sm font-bold tabular-nums text-slate-400 dark:text-slate-500">
                    Rp
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    disabled={saving || saved}
                    value={formatNumberWithSeparators(amount)}
                    onChange={(e) => handleAmountChange(e.target.value)}
                    placeholder="0"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900 text-rose-600 dark:text-rose-400 text-lg font-black tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 disabled:opacity-60"
                  />
                </div>
              </div>

              {/* Merchant / Toko */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Merchant / Toko
                </label>
                <input
                  type="text"
                  disabled={saving || saved}
                  value={merchantName}
                  onChange={(e) => setMerchantName(e.target.value)}
                  placeholder="Nama toko / merchant"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 disabled:opacity-60"
                />
              </div>

              {/* Kategori & Tanggal */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Kategori
                  </label>
                  <select
                    disabled={saving || saved}
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 disabled:opacity-60"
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

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Tanggal
                  </label>
                  <input
                    type="date"
                    disabled={saving || saved}
                    max={getTodayWib()}
                    value={transactionDate}
                    onChange={(e) => setTransactionDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 disabled:opacity-60"
                  />
                </div>
              </div>

              {/* Sumber Akun */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Sumber Akun
                </label>
                {accountOptions.length === 0 && (
                  <div className="rounded-xl border border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/30 p-2.5 text-[11px] text-amber-800 dark:text-amber-200 space-y-0.5">
                    <p className="font-semibold">Belum ada rekening di dompet kamu.</p>
                    <p>
                      Tambahkan dompet dulu di halaman{' '}
                      <Link href="/wallets" className="font-bold underline underline-offset-2">
                        Dompet
                      </Link>{' '}
                      supaya transaksi tercatat ke saldo yang benar.
                    </p>
                  </div>
                )}
                <select
                  disabled={saving || saved || accountOptions.length === 0}
                  value={accountOptions.includes(sourceAccount) ? sourceAccount : ''}
                  onChange={(e) => setSourceAccount(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 disabled:opacity-60"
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
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Deskripsi
                </label>
                <input
                  type="text"
                  disabled={saving || saved}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Catatan transaksi..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 disabled:opacity-60"
                />
              </div>
            </div>

            <div className="px-5 pb-5 space-y-2.5">
              {saved ? (
                <div className="flex items-center justify-center gap-2 py-3.5 bg-emerald-50 dark:bg-emerald-950/30 rounded-2xl border border-emerald-200 dark:border-emerald-800">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-emerald-700 dark:text-emerald-300 font-bold">Transaksi Berhasil Disimpan!</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving || accountOptions.length === 0}
                  className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-600 dark:text-slate-950 font-bold flex items-center justify-center gap-2 shadow-md transition-all disabled:opacity-50"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {saving ? 'Menyimpan...' : '✅ Simpan Transaksi'}
                </button>
              )}

              <button
                type="button"
                onClick={handleRetakePhoto}
                disabled={saving}
                className="w-full py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-sm flex items-center justify-center gap-2 border border-slate-200 dark:border-slate-700 transition-colors disabled:opacity-50"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Ulangi Foto</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
