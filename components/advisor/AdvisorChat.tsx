'use client'

import { useState, useRef, useEffect } from 'react'
import Link from 'next/link'
import { motion, AnimatePresence } from 'framer-motion'
import { Send, Loader2, Bot, User, Trash2, Cloud, ArrowLeft } from 'lucide-react'
import { ChatMessage, TransactionDraft } from '@/types'
import { TransactionDraftCard } from './TransactionDraftCard'
import { cn } from '@/lib/utils'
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
  content: 'Halo! Aku RayFin AI 🤖\nKirim transaksi ("Beli bensin 30rb cash") atau tanyakan kondisi keuanganmu. Riwayat chat ini tersinkronisasi otomatis ke akun cloud kamu!',
  timestamp: new Date(),
}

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
            setMessages(restored)
          }
        } else {
          // Check if local storage has old messages to migrate
          const localSaved = localStorage.getItem(STORAGE_KEY)
          if (localSaved) {
            try {
              const parsed = JSON.parse(localSaved)
              if (Array.isArray(parsed) && parsed.length > 0) {
                if (active) setMessages(parsed.map((m: any) => ({ ...m, timestamp: new Date(m.timestamp) })))
                // Send bulk migration to cloud
                fetch('/api/advisor/chat', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ bulk: true, messages: parsed }),
                }).then(() => {
                  localStorage.removeItem(STORAGE_KEY)
                })
              }
            } catch {}
          }
        }
      } catch (e) {
        console.warn('Gagal memuat chat cloud:', e)
        showToast('Riwayat chat cloud gagal dimuat. Percakapan baru tetap bisa dilakukan.', 'error')
      } finally {
        if (active) setIsSyncing(false)
      }
    }

    loadCloudHistory()

    return () => {
      active = false
    }
  }, [])

  // Auto-scroll on new message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // 2. Auto-grow textarea with reactive effect
  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.style.height = 'auto'
      const newHeight = Math.min(Math.max(inputRef.current.scrollHeight, 36), 120)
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
      showToast('Riwayat percakapan AI dihapus')
    } catch (e) {
      console.error('Failed to clear cloud chat:', e)
      showToast('Gagal menghapus riwayat cloud. Coba lagi ya.', 'error')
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
    if (inputRef.current) {
      inputRef.current.style.height = '36px'
    }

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
    <div className="relative flex flex-col flex-1 min-h-0 w-full bg-white dark:bg-[#111827] sm:rounded-3xl sm:border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
      {/* Unified chat header (replaces the old page + card double header) */}
      <div className="px-4 sm:px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 flex-shrink-0 bg-slate-50/70 dark:bg-slate-900/30">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href="/"
            className="p-2 -ml-1 rounded-xl text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors lg:hidden"
            title="Kembali ke Dashboard"
            aria-label="Kembali ke Dashboard"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="h-9 w-9 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center shrink-0">
            <Bot className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50 leading-tight flex items-center gap-1.5">
              <span className="truncate">RayFin AI Advisor</span>
              <span className="inline-flex items-center gap-1 text-[10px] font-normal px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40 shrink-0">
                <Cloud className="h-2.5 w-2.5" />
                <span className="hidden sm:inline">Cloud Sync</span>
              </span>
            </h1>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse flex-shrink-0" />
              <span className="text-slate-500 dark:text-slate-400 text-[11px] truncate">
                Online · Data real-time · Tersinkron per-akun
              </span>
            </div>
          </div>
        </div>

        <button
          onClick={() => setConfirmReset(true)}
          title="Hapus riwayat chat"
          aria-label="Hapus riwayat chat"
          className="p-2 text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      {/* Message list */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={cn(
              'flex gap-2.5 max-w-[85%]',
              msg.role === 'user' ? 'ml-auto flex-row-reverse' : 'mr-auto'
            )}
          >
            <div
              className={cn(
                'h-7 w-7 rounded-full flex items-center justify-center shrink-0 mt-0.5',
                msg.role === 'user'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              )}
            >
              {msg.role === 'user' ? <User className="h-3.5 w-3.5" /> : <Bot className="h-3.5 w-3.5" />}
            </div>

            <div className="space-y-2">
              <div
                className={cn(
                  'rounded-2xl px-4 py-2.5 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap',
                  msg.role === 'user'
                    ? 'bg-emerald-600 text-white rounded-tr-xs'
                    : 'bg-slate-100 dark:bg-slate-800/90 text-slate-900 dark:text-slate-100 rounded-tl-xs border border-slate-200/50 dark:border-slate-700/50'
                )}
              >
                {msg.content}
              </div>

              {/* Render TransactionDraftCard(s) if message has drafts or legacy draft */}
              {msg.type === 'TRANSACTION' && (() => {
                const drafts = getMessageDrafts(msg)
                if (drafts.length === 0) return null
                const savedFlags = getMessageDraftsSaved(msg, drafts.length)
                return (
                  <div className="space-y-2">
                    {drafts.map((draftItem, idx) => (
                      <TransactionDraftCard
                        key={`${msg.id}-draft-${idx}`}
                        draft={draftItem}
                        label={
                          drafts.length > 1
                            ? `Transaksi ${idx + 1} dari ${drafts.length}`
                            : undefined
                        }
                        saved={savedFlags[idx]}
                        onSaved={(savedDraft) => handleDraftSaved(msg, idx, savedDraft)}
                      />
                    ))}
                  </div>
                )
              })()}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex gap-2.5 max-w-[85%] mr-auto">
            <div className="h-7 w-7 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
              <Bot className="h-3.5 w-3.5" />
            </div>
            <div className="rounded-2xl rounded-tl-xs px-4 py-2.5 bg-slate-100 dark:bg-slate-800/90 border border-slate-200/50 dark:border-slate-700/50 flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-emerald-500" />
              <span className="text-xs text-slate-500 dark:text-slate-400">RayFin AI sedang berpikir...</span>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Quick suggestions */}
      {messages.length <= 2 && (
        <div className="px-4 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar border-t border-slate-100 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-900/20">
          {SUGGESTIONS.map((s, idx) => (
            <button
              key={idx}
              onClick={() => send(s)}
              className="text-[11px] whitespace-nowrap px-3 py-1.5 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-emerald-500 dark:hover:border-emerald-500 transition-colors"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {/* Input bar */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
        <div className="relative flex items-end gap-2 bg-slate-50 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 rounded-2xl p-1.5 focus-within:border-emerald-600 dark:focus-within:border-emerald-400 focus-within:ring-2 focus-within:ring-emerald-600/20 transition-all">
          <textarea
            ref={inputRef}
            rows={1}
            value={input}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            placeholder="Tulis transaksi atau pertanyaanmu..."
            className="flex-1 bg-transparent border-0 resize-none py-1.5 px-2.5 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none max-h-32"
          />
          <button
            onClick={() => send()}
            disabled={!input.trim() || loading}
            className="p-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white transition-colors shrink-0 shadow-sm"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Reset chat confirmation */}
      {confirmReset && (
        <div className="absolute inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setConfirmReset(false)}
          />
          <div
            role="alertdialog"
            aria-modal="true"
            aria-label="Konfirmasi hapus riwayat chat"
            className="relative w-full max-w-sm bg-white dark:bg-[#111827] rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-2xl bg-rose-100 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/50 flex items-center justify-center flex-shrink-0">
                <Trash2 className="h-5 w-5 text-rose-600 dark:text-rose-400" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Hapus riwayat chat?</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Seluruh percakapan AI Advisor di akun cloud ini akan dihapus permanen.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={performResetChat}
                className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md transition-all active:scale-95"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
