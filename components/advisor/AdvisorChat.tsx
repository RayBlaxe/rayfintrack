'use client'

import { useState, useRef, useEffect } from 'react'
import Link from 'next/link'
import { ArrowLeft, Loader2, Send, Trash2 } from 'lucide-react'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { Skeleton } from '@/components/ui/skeleton'
import { ChatMessage, TransactionDraft } from '@/types'
import { TransactionDraftCard } from './TransactionDraftCard'
import { showToast } from '@/components/ui/toast'

const SUGGESTIONS = [
  'Beli bensin 30rb cash',
  'Servis motor dan ganti oli 85rb BCA',
  'Berapa saldo kas dan tabungan saya?',
  'Bagaimana kondisi keuangan bulan ini?',
]

const STORAGE_KEY = 'rayfin_ai_chat_v1'

const INITIAL_WELCOME: ChatMessage = {
  id: '0',
  role: 'assistant',
  type: 'TEXT',
  content: 'Halo! Aku RayFin AI.\nKirim transaksi, misalnya "Beli bensin 30rb cash", atau tanyakan kondisi keuanganmu.',
  timestamp: new Date(),
}

/** Composer height bounds in px: one line is a full touch target, then it grows and scrolls. */
const COMPOSER_MIN_HEIGHT = 44
const COMPOSER_MAX_HEIGHT = 128

function getMessageDrafts(msg: ChatMessage): TransactionDraft[] {
  if (Array.isArray(msg.drafts) && msg.drafts.length > 0) {
    return msg.drafts
  }
  if (msg.draft) {
    return [msg.draft]
  }
  return []
}

function getMessageDraftsSaved(msg: ChatMessage, count: number): boolean[] {
  if (Array.isArray(msg.drafts_saved) && msg.drafts_saved.length > 0) {
    return Array.from({ length: count }, (_, idx) => Boolean(msg.drafts_saved?.[idx]))
  }
  return Array.from({ length: count }, () => Boolean(msg.saved))
}

export function AdvisorChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_WELCOME])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [isSyncing, setIsSyncing] = useState(true)
  const [confirmReset, setConfirmReset] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const historyShownRef = useRef(false)
  const persistPromisesRef = useRef<Map<string, Promise<string | null>>>(new Map())
  const persistedIdsRef = useRef<Map<string, string>>(new Map())
  const draftProgressRef = useRef<
    Map<string, { drafts: TransactionDraft[]; draftsSaved: boolean[] }>
  >(new Map())

  // 1. Load history from Cloud API (with localStorage auto-migration)
  useEffect(() => {
    let active = true

    async function loadCloudHistory() {
      try {
        const res = await fetch('/api/advisor/chat')
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const data = await res.json()

        if (data.messages && Array.isArray(data.messages) && data.messages.length > 0) {
          if (active) {
            const restored: ChatMessage[] = data.messages.map((m: any) => {
              const idStr = m.id ? String(m.id) : Date.now().toString()
              const drafts =
                Array.isArray(m.drafts) && m.drafts.length > 0 ? m.drafts : undefined
              const draftsSaved = Array.isArray(m.drafts_saved)
                ? m.drafts_saved.map(Boolean)
                : undefined
              return {
                id: idStr,
                dbId: m.id ? String(m.id) : undefined,
                role: m.role,
                type: m.type || 'TEXT',
                content: m.content || '',
                draft: m.draft || undefined,
                drafts,
                drafts_saved: draftsSaved,
                saved: m.saved || false,
                timestamp: new Date(m.created_at || m.timestamp || Date.now()),
              }
            })
            // Keep anything sent while the history was still loading.
            const restoredIds = new Set(restored.map((m) => m.id))
            setMessages((prev) => [
              ...restored,
              ...prev.filter(
                (m) =>
                  m.id !== INITIAL_WELCOME.id &&
                  !restoredIds.has(persistedIdsRef.current.get(m.id) ?? '')
              ),
            ])
          }
        } else {
          // The legacy shared localStorage key belonged to whoever used the
          // device last, so it is never uploaded to the current account.
          localStorage.removeItem(STORAGE_KEY)
        }
      } catch (e) {
        console.warn('Gagal memuat chat cloud:', e)
        showToast('Riwayat chat gagal dimuat. Kamu tetap bisa mulai percakapan baru.', 'error')
      } finally {
        if (active) setIsSyncing(false)
      }
    }

    loadCloudHistory()

    return () => {
      active = false
    }
  }, [])

  // Scroll to the newest message. The first time jumps there, so a long history doesn't animate past.
  useEffect(() => {
    if (isSyncing) return
    bottomRef.current?.scrollIntoView({ behavior: historyShownRef.current ? 'smooth' : 'auto' })
    historyShownRef.current = true
  }, [messages.length, loading, isSyncing])

  // 2. Auto-grow textarea with reactive effect
  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.style.height = 'auto'
      const newHeight = Math.min(
        Math.max(inputRef.current.scrollHeight, COMPOSER_MIN_HEIGHT),
        COMPOSER_MAX_HEIGHT
      )
      inputRef.current.style.height = `${newHeight}px`
    }
  }, [input])

  function handleInputChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    setInput(e.target.value)
  }

  async function performResetChat() {
    setConfirmReset(false)
    const fresh = [{ ...INITIAL_WELCOME, timestamp: new Date() }]
    persistPromisesRef.current.clear()
    persistedIdsRef.current.clear()
    draftProgressRef.current.clear()
    setMessages(fresh)
    localStorage.removeItem(STORAGE_KEY)
    try {
      const res = await fetch('/api/advisor/chat', { method: 'DELETE' })
      if (!res.ok) throw new Error('HTTP ' + res.status)
      showToast('Riwayat chat dihapus')
    } catch (e) {
      console.error('Failed to clear cloud chat:', e)
      showToast('Gagal menghapus riwayat chat. Coba lagi ya.', 'error')
    }
  }

  function buildContextHistory(allMsgs: ChatMessage[]) {
    return allMsgs.slice(-10).map(m => {
      if (m.role === 'assistant' && m.type === 'TRANSACTION') {
        const drafts = getMessageDrafts(m)
        if (drafts.length > 0) {
          const savedFlags = getMessageDraftsSaved(m, drafts.length)
          const summaries = drafts.map((d, idx) => {
            const isSaved = savedFlags[idx] ? 'TELAH DISIMPAN KE BUKU KAS' : 'SELESAI DITAMPILKAN'
            const amt = d.amount?.toLocaleString('id-ID') ?? '0'
            return `Transaksi "${d.description}" (${d.flow_type}) Rp ${amt} ${isSaved}`
          })
          return {
            role: 'assistant',
            content: `[SISTEM: ${summaries.join('; ')}. Jangan proses ulang transaksi ini.] ${m.content || ''}`,
          }
        }
      }
      return {
        role: m.role,
        content: m.content || '',
      }
    })
  }

  function persistToCloud(msg: ChatMessage): Promise<string | null> {
    const promise = (async () => {
      try {
        const res = await fetch('/api/advisor/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: msg }),
        })
        if (!res.ok) return null
        const data = await res.json()
        const dbId = data?.message?.id ? String(data.message.id) : null
        if (dbId) {
          persistedIdsRef.current.set(msg.id, dbId)
          setMessages(prev =>
            prev.map(m => (m.id === msg.id ? { ...m, dbId } : m))
          )
        }
        return dbId
      } catch (e) {
        console.warn('Gagal sync pesan ke cloud:', e)
        return null
      }
    })()
    persistPromisesRef.current.set(msg.id, promise)
    return promise
  }

  async function handleDraftSaved(
    msg: ChatMessage,
    draftIdx: number,
    savedDraft?: TransactionDraft
  ) {
    const existingEntry = draftProgressRef.current.get(msg.id)
    const baseDrafts = existingEntry?.drafts ?? getMessageDrafts(msg)
    const count = Math.max(baseDrafts.length, draftIdx + 1)
    const baseSaved = existingEntry?.draftsSaved ?? getMessageDraftsSaved(msg, count)

    const nextDraftsSaved = [...baseSaved]
    nextDraftsSaved[draftIdx] = true

    const nextDrafts = baseDrafts.map((d, i) =>
      i === draftIdx && savedDraft ? savedDraft : d
    )
    const allSaved = nextDraftsSaved.length > 0 && nextDraftsSaved.every(Boolean)

    draftProgressRef.current.set(msg.id, {
      drafts: nextDrafts,
      draftsSaved: nextDraftsSaved,
    })

    setMessages(prev =>
      prev.map(m => {
        if (m.id !== msg.id) return m
        return {
          ...m,
          draft:
            m.draft && (!m.drafts || m.drafts.length <= 1)
              ? (savedDraft ?? m.draft)
              : m.draft,
          drafts: m.drafts ? nextDrafts : m.drafts,
          drafts_saved: nextDraftsSaved,
          saved: allSaved,
        }
      })
    )

    try {
      let targetId = msg.dbId ?? persistedIdsRef.current.get(msg.id) ?? null
      if (!targetId && persistPromisesRef.current.has(msg.id)) {
        targetId = await persistPromisesRef.current.get(msg.id)!
      }
      if (!targetId) {
        targetId = msg.id
      }

      const latest = draftProgressRef.current.get(msg.id) ?? {
        drafts: nextDrafts,
        draftsSaved: nextDraftsSaved,
      }
      const latestAllSaved =
        latest.draftsSaved.length > 0 && latest.draftsSaved.every(Boolean)

      const payload: Record<string, unknown> = {
        id: targetId,
        saved: latestAllSaved,
        drafts_saved: latest.draftsSaved,
      }
      if (msg.drafts && msg.drafts.length > 0) {
        payload.drafts = latest.drafts
      }
      if (msg.draft && (!msg.drafts || msg.drafts.length <= 1) && latest.drafts[0]) {
        payload.draft = latest.drafts[0]
      }

      await fetch('/api/advisor/chat', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
    } catch (e) {
      console.warn('Gagal memperbarui status simpan draft ke cloud:', e)
    }
  }

  async function send(text = input.trim()) {
    if (!text || loading) return
    setInput('')

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      type: 'TEXT',
      content: text,
      timestamp: new Date(),
    }
    setMessages(prev => [...prev, userMsg])
    persistToCloud(userMsg)

    setLoading(true)

    try {
      const history = buildContextHistory(messages)

      const res = await fetch('/api/advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, history }),
      })
      let data: any = null
      try {
        data = await res.json()
      } catch {
        data = null
      }
      if (!res.ok || !data || typeof data !== 'object' || typeof data.error === 'string') {
        const friendly =
          data && typeof data.error === 'string' && data.error
            ? `Maaf, ${data.error}`
            : 'Maaf, AI Advisor gagal merespons. Coba lagi ya! 🙏'
        throw new Error(friendly)
      }

      const normalizedDrafts: TransactionDraft[] | undefined =
        Array.isArray(data.drafts) && data.drafts.length > 0
          ? data.drafts
          : data.draft
            ? [data.draft]
            : undefined
      const content = typeof data.content === 'string' ? data.content : ''

      if (!content && !normalizedDrafts) {
        throw new Error('Maaf, AI Advisor mengirim respons kosong. Coba lagi ya! 🙏')
      }

      const aiMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        type: data.type === 'TRANSACTION' && normalizedDrafts ? 'TRANSACTION' : 'TEXT',
        content: content || 'Berikut draft transaksinya:',
        draft:
          normalizedDrafts && normalizedDrafts.length === 1
            ? (data.draft ?? normalizedDrafts[0])
            : undefined,
        drafts: normalizedDrafts,
        drafts_saved: normalizedDrafts ? normalizedDrafts.map(() => false) : undefined,
        saved: false,
        timestamp: new Date(),
      }
      setMessages(prev => [...prev, aiMsg])
      persistToCloud(aiMsg)
    } catch (e) {
      const raw = e instanceof Error ? e.message : ''
      const errMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        type: 'TEXT',
        content: raw.startsWith('Maaf') ? raw : 'Maaf, terjadi kesalahan koneksi. Coba lagi! 🙏',
        timestamp: new Date(),
      }
      setMessages(prev => [...prev, errMsg])
    } finally {
      setLoading(false)
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      send()
    }
  }

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col overflow-hidden border-border bg-card sm:rounded-xl sm:border">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-4 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top))] sm:pt-2 md:px-5">
        {/* The dock is hidden on this page, so below lg this is the way out */}
        <Link
          href="/"
          aria-label="Kembali ke Dashboard"
          className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground lg:hidden"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-xl font-semibold tracking-tight text-foreground md:text-2xl">
          Advisor
        </h1>

        <button
          type="button"
          onClick={() => setConfirmReset(true)}
          disabled={isSyncing}
          title="Hapus riwayat chat"
          aria-label="Hapus riwayat chat"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-expense/10 hover:text-expense disabled:opacity-50"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Message list */}
      <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 md:px-5">
        <div role="log" aria-label="Percakapan" aria-busy={isSyncing} className="mx-auto w-full max-w-2xl space-y-6">
          {isSyncing && (
            <div aria-label="Memuat riwayat chat" className="space-y-6">
              <Skeleton className="ml-auto h-11 w-48 rounded-xl" />
              <div className="space-y-2">
                <Skeleton className="h-4 w-full max-w-md" />
                <Skeleton className="h-4 w-64 max-w-full" />
              </div>
            </div>
          )}

          {messages.map((msg) => {
            // The welcome text would flash before a restored history replaces it.
            if (isSyncing && msg.id === INITIAL_WELCOME.id) return null

            if (msg.role === 'user') {
              return (
                <div
                  key={msg.id}
                  className="ml-auto w-fit max-w-[min(85%,65ch)] whitespace-pre-wrap break-words rounded-xl bg-primary px-4 py-2.5 text-base leading-relaxed text-primary-foreground"
                >
                  <span className="sr-only">Kamu: </span>
                  {msg.content}
                </div>
              )
            }

            const drafts = msg.type === 'TRANSACTION' ? getMessageDrafts(msg) : []
            const savedFlags = getMessageDraftsSaved(msg, drafts.length)
            return (
              <div key={msg.id} className="space-y-3">
                <p className="max-w-[65ch] whitespace-pre-wrap break-words text-base leading-relaxed text-foreground">
                  <span className="sr-only">Advisor: </span>
                  {msg.content}
                </p>
                {drafts.length > 0 && (
                  <div className="max-w-md space-y-2">
                    {drafts.map((draftItem, idx) => (
                      <TransactionDraftCard
                        key={`${msg.id}-draft-${idx}`}
                        draft={draftItem}
                        label={drafts.length > 1 ? `Transaksi ${idx + 1} dari ${drafts.length}` : undefined}
                        saved={savedFlags[idx]}
                        onSaved={(savedDraft) => handleDraftSaved(msg, idx, savedDraft)}
                      />
                    ))}
                  </div>
                )}
              </div>
            )
          })}

          {loading && (
            <div role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              RayFin AI sedang berpikir...
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      {/* Composer, with the suggestions always one tap away */}
      <div className="shrink-0 border-t border-border pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-2 sm:pb-3">
        <div className="mx-auto w-full max-w-2xl">
          <div role="group" aria-label="Contoh pesan" className="scrollbar-hide flex gap-2 overflow-x-auto px-4 py-1">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => send(s)}
                disabled={loading}
                className="h-11 shrink-0 whitespace-nowrap rounded-lg border border-border px-3 text-sm text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground disabled:opacity-50 md:h-9"
              >
                {s}
              </button>
            ))}
          </div>

          <div className="mx-4 mt-1.5 flex items-end gap-2 rounded-xl border border-input bg-card p-1 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/30">
            <textarea
              ref={inputRef}
              aria-label="Pesan untuk Advisor"
              rows={1}
              value={input}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              placeholder="Tulis transaksi atau pertanyaan"
              className="h-11 min-w-0 flex-1 resize-none border-0 bg-transparent px-3 py-2.5 text-base text-foreground outline-none placeholder:text-muted-foreground"
            />
            <button
              type="button"
              onClick={() => send()}
              disabled={!input.trim() || loading}
              aria-label="Kirim pesan"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-40"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Reset chat confirmation */}
      <ConfirmDialog
        open={confirmReset}
        title="Hapus riwayat chat?"
        description="Seluruh percakapan AI Advisor di akun ini akan dihapus permanen."
        confirmLabel="Ya, hapus"
        onConfirm={performResetChat}
        onClose={() => setConfirmReset(false)}
      />
    </div>
  )
}
