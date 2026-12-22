'use client'

import { useState, useEffect } from 'react'
import { CheckCircle2, Loader2, RotateCcw } from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { DEFAULT_AI_RULES } from '@/lib/constants'

export default function AiRulesPage() {
  const [rules, setRules] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [statusMsg, setStatusMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    async function loadRules() {
      try {
        const res = await fetch('/api/user/ai-rules')
        const data = await res.json()
        if (data.rules_text) {
          setRules(data.rules_text)
        } else {
          setRules(DEFAULT_AI_RULES)
        }
      } catch {
        setRules(DEFAULT_AI_RULES)
      } finally {
        setLoading(false)
      }
    }
    loadRules()
  }, [])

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
      setStatusMsg('Aturan AI berhasil disimpan dan langsung aktif!')
    } catch (err: any) {
      setErrorMsg(err.message || 'Terjadi kesalahan')
    } finally {
      setSaving(false)
    }
  }

  const handleResetDefault = () => {
    if (confirm('Kembalikan aturan AI ke format bawaan?')) {
      setRules(DEFAULT_AI_RULES)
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

      <section className="space-y-4 rounded-xl border border-border bg-card p-4 md:p-5">
        <div>
          <label htmlFor="ai-rules" className="block text-base font-semibold text-foreground">
            Aturan dan kebiasaanmu
          </label>
          <p id="ai-rules-hint" className="mb-3 mt-1 text-sm text-muted-foreground">
            Contoh: semua biaya bensin dan perawatan kendaraan harian masuk ke kategori Transportasi, bukan Operasional.
          </p>

          {loading ? (
            <Skeleton className="h-44 w-full rounded-lg" />
          ) : (
            <textarea
              id="ai-rules"
              aria-describedby="ai-rules-hint"
              value={rules}
              onChange={(e) => setRules(e.target.value)}
              rows={7}
              placeholder="Tulis aturan kategorisasi di sini..."
              className="w-full rounded-lg border border-input bg-card p-3 text-base leading-relaxed text-foreground placeholder:text-muted-foreground md:text-sm"
            />
          )}
        </div>

        {statusMsg && (
          <p role="status" className="flex items-center gap-2 text-sm text-income">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {statusMsg}
          </p>
        )}
        {errorMsg && <p role="alert" className="text-sm text-expense">{errorMsg}</p>}

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            onClick={handleSave}
            disabled={saving || loading}
            className="h-11 rounded-lg shadow-none"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {saving ? 'Menyimpan...' : 'Simpan aturan'}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={handleResetDefault}
            disabled={saving || loading}
            className="h-11 rounded-lg"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Kembalikan ke bawaan
          </Button>
        </div>
      </section>
    </div>
  )
}
