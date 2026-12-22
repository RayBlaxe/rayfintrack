'use client'

import { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, Loader2, RotateCcw } from 'lucide-react'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { FIELD_CLASS, FormError } from '@/components/shared/FormDialog'
import { PageHeader } from '@/components/shared/PageHeader'
import { ErrorBanner } from '@/components/shared/StateFeedback'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { DEFAULT_AI_RULES } from '@/lib/constants'
import { friendlyTransactionError } from '@/lib/errorMessages'
import { cn } from '@/lib/utils'

export default function AiRulesPage() {
  const [rules, setRules] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [saving, setSaving] = useState(false)
  const [statusMsg, setStatusMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [confirmReset, setConfirmReset] = useState(false)

  const loadRules = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      const res = await fetch('/api/user/ai-rules')
      if (!res.ok) throw new Error('Aturan AI gagal dimuat.')
      const data = await res.json()
      setRules(data.rules_text || DEFAULT_AI_RULES)
    } catch (err) {
      setLoadError(friendlyTransactionError(err, 'Aturan AI gagal dimuat.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadRules()
  }, [loadRules])

  const editRules = (next: string) => {
    setRules(next)
    setStatusMsg('')
    setErrorMsg('')
  }

  const handleSave = async () => {
    setSaving(true)
    setStatusMsg('')
    setErrorMsg('')
    try {
      const res = await fetch('/api/user/ai-rules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rules_text: rules }),
      })
      if (!res.ok) throw new Error('Gagal menyimpan aturan')
      setStatusMsg('Aturan AI disimpan dan langsung aktif')
    } catch (err) {
      setErrorMsg(friendlyTransactionError(err, 'Gagal menyimpan aturan'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Aturan AI Advisor"
        description="Dibaca AI setiap kali kamu chat atau mencatat transaksi"
        backHref="/profile"
        backLabel="Kembali ke Profil"
      />

      {loadError ? (
        // No editor here: saving over rules that never loaded would erase them.
        <ErrorBanner title="Gagal memuat aturan" message={loadError} onRetry={() => void loadRules()} />
      ) : (
        <section className="space-y-4 rounded-xl border border-border bg-card p-4 md:p-5">
          <div>
            <label htmlFor="ai-rules" className="block text-base font-semibold text-foreground">
              Aturan dan kebiasaanmu
            </label>
            <p id="ai-rules-hint" className="mb-3 mt-1 text-sm text-muted-foreground">
              Contoh: semua biaya bensin dan perawatan kendaraan harian masuk ke kategori Transportasi, bukan
              Operasional.
            </p>

            {loading ? (
              <Skeleton className="h-48 w-full rounded-lg" />
            ) : (
              <textarea
                id="ai-rules"
                aria-describedby="ai-rules-hint"
                value={rules}
                onChange={(e) => editRules(e.target.value)}
                rows={8}
                placeholder="Tulis aturan kategorisasi di sini..."
                className={cn(FIELD_CLASS, 'block h-auto py-2.5 leading-relaxed')}
              />
            )}
          </div>

          <FormError message={errorMsg} />
          {statusMsg && (
            <p role="status" className="flex items-center gap-2 text-sm text-income">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              {statusMsg}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              onClick={handleSave}
              disabled={saving || loading}
              className="h-11 rounded-lg shadow-none md:h-10"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {saving ? 'Menyimpan...' : 'Simpan aturan'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setConfirmReset(true)}
              disabled={saving || loading}
              className="h-11 rounded-lg md:h-10"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Kembalikan ke bawaan
            </Button>
          </div>
        </section>
      )}

      <ConfirmDialog
        open={confirmReset}
        title="Kembalikan ke aturan bawaan?"
        description="Teks yang kamu tulis akan diganti dengan aturan bawaan. Aturan yang aktif baru berubah setelah kamu menyimpannya."
        confirmLabel="Ya, kembalikan"
        onConfirm={() => {
          editRules(DEFAULT_AI_RULES)
          setConfirmReset(false)
        }}
        onClose={() => setConfirmReset(false)}
      />
    </div>
  )
}
