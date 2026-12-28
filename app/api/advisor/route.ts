import { NextRequest, NextResponse } from 'next/server'
import {
  GoogleGenAI,
  type Content,
  type GenerateContentConfig,
  type GenerateContentResponse,
  type Part,
} from '@google/genai'
import type { SupabaseClient, User } from '@supabase/supabase-js'
import { CATEGORY_EMOJI, DEFAULT_AI_RULES, INTERNAL_CATEGORIES, excludeBalanceAdjustments } from '@/lib/constants'
import { sanitizeTransactionDate } from '@/lib/formatters'
import { GEMINI_API_KEY } from '@/lib/supabase/config'
import { getSupabaseServer } from '@/lib/supabase/server'
import {
  ADVISOR_TOOL_DECLARATIONS,
  ANALYTICAL_TOOLS_SYSTEM_RULE,
  executeAdvisorTool,
  formatToolResultsBlock,
  parseAdvisorResponse,
  type ToolExecutionRecord,
} from '@/lib/advisorTools'

const MAX_TOOL_TURNS = 3

// Input caps: every accepted request is forwarded to a paid model.
const MAX_MESSAGE_CHARS = 4000
const MAX_HISTORY_ITEMS = 50
const MAX_HISTORY_ITEM_CHARS = 8000

const ACCOUNT_ENUM = [
  'BCA', 'CIMB_NIAGA', 'CIMB_OCTO_PAY', 'SEABANK', 'SHOPEEPAY',
  'GOPAY', 'DANA', 'CASH', 'MEGA_SYARIAH', 'HONEST_CARD', 'SPAYLATER', 'STOCKBIT',
  'VOUCHER_MAP', 'E-WALLET', 'OTHER'
]

const FLOW_ENUM = ['EXPENSE', 'INCOME', 'TRANSFER_INTERNAL']

/** Built-in categories the model may pick from. */
const DEFAULT_CATEGORY_ENUM = Object.keys(CATEGORY_EMOJI).filter((name) => !INTERNAL_CATEGORIES.includes(name))

async function getFinancialSnapshotAndUserRules(sb: SupabaseClient, user: User) {
  try {
    const now = new Date()
    const monthYear = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
    const startDate = `${monthYear}-01`
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
    const endDate = `${monthYear}-${String(lastDay).padStart(2, '0')}`

    const [{ data: accounts }, { data: txns }, { data: budgets }, { data: rulesData }, { data: customCats }] = await Promise.all([
      sb.from('accounts').select('account_name, current_balance'),
      sb.from('transactions').select('flow_type, amount, category, raw_prompt').gte('transaction_date', startDate).lte('transaction_date', endDate),
      sb.from('budgets').select('category, limit_amount').eq('month_year', monthYear),
      sb.from('user_ai_rules').select('rules_text').eq('user_id', user.id).single(),
      sb.from('user_categories').select('name').eq('user_id', user.id),
    ])

    const balances = (accounts ?? []).map((a: any) => `${a.account_name}: Rp ${a.current_balance.toLocaleString('id-ID')}`).join(', ')
    const counted = excludeBalanceAdjustments(txns ?? [])
    const totalExpense = counted.filter((t: any) => t.flow_type === 'EXPENSE').reduce((s: number, t: any) => s + Number(t.amount), 0)
    const totalIncome = counted.filter((t: any) => t.flow_type === 'INCOME').reduce((s: number, t: any) => s + Number(t.amount), 0)
    const budgetSummary = (budgets ?? []).map((b: any) => `${b.category}: limit Rp ${b.limit_amount.toLocaleString('id-ID')}`).join(', ')

    // Build category list combining default categories with custom categories
    const userCategories = (customCats ?? [])
      .map((c: any) => c.name)
      .filter((name: string) => name && !INTERNAL_CATEGORIES.includes(name))
    const combinedCategories = Array.from(new Set([...DEFAULT_CATEGORY_ENUM, ...userCategories]))

    // Get custom user AI rules
    let userRulesText = rulesData?.rules_text
    if (!userRulesText && user.user_metadata?.ai_rules) {
      userRulesText = user.user_metadata.ai_rules
    }
    if (!userRulesText) {
      userRulesText = DEFAULT_AI_RULES
    }

    const snapshot = `Saldo akun: ${balances}. Bulan ini: pemasukan Rp ${totalIncome.toLocaleString('id-ID')}, pengeluaran Rp ${totalExpense.toLocaleString('id-ID')}. Budget: ${budgetSummary || 'belum diset'}.`

    return {
      snapshot,
      userRulesText,
      categories: combinedCategories,
    }
  } catch {
    return {
      snapshot:'Snapshot keuangan tidak tersedia.',
      userRulesText: DEFAULT_AI_RULES,
      categories: DEFAULT_CATEGORY_ENUM,
    }
  }
}

async function generateWithModelFallback(
  ai: GoogleGenAI,
  contents: Content[],
  config: GenerateContentConfig
): Promise<GenerateContentResponse> {
  try {
    return await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents,
      config,
    })
  } catch (modelErr) {
    console.warn('Fallback to gemini-3.5-flash-lite:', modelErr)
    return await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents,
      config,
    })
  }
}

export async function POST(request: NextRequest) {
  try {
    // proxy.ts skips /api, so authenticate here before parsing input,
    // querying data or calling the model.
    const sb: SupabaseClient = await getSupabaseServer()
    const { data: { user }, error: authError } = await sb.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    const userId = user.id

    const body = await request.json().catch(() => null)
    const message: unknown = body?.message
    const history: unknown = body?.history ?? []
    if (typeof message !== 'string' || !message.trim()) {
      return NextResponse.json({ error: 'pesan tidak boleh kosong.' }, { status: 400 })
    }
    if (message.length > MAX_MESSAGE_CHARS) {
      return NextResponse.json(
        { error: `pesan terlalu panjang. Maksimal ${MAX_MESSAGE_CHARS} karakter.` },
        { status: 400 }
      )
    }
    if (!Array.isArray(history)) {
      return NextResponse.json({ error: 'format riwayat chat tidak valid.' }, { status: 400 })
    }

    const now = new Date()
    const todayStr = now.toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' }) // format YYYY-MM-DD
    const dayName = now.toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', weekday: 'long' })
    const yesterdayDate = new Date(now.getTime() - 24 * 60 * 60 * 1000)
    const yesterdayStr = yesterdayDate.toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' })

    const { snapshot, userRulesText, categories } = await getFinancialSnapshotAndUserRules(sb, user)

    const systemPrompt = `Kamu adalah RayFin AI Advisor — asisten keuangan pribadi cerdas dan akuntan pribadi.
Hari ini: ${dayName}, ${todayStr} (kemarin: ${yesterdayStr}).
Snapshot keuangan pengguna saat ini: ${snapshot}

DAFTAR KATEGORI VALID:
[${categories.join(', ')}]

ATURAN KHUSUS PENGGUNA (PRIORITAS TERTINGGI — WAJIB DIPATUHI):
${userRulesText}

ATURAN KATEGORISASI TRANSPORTASI & KENDARAAN:
- Setiap pengeluaran terkait kendaraan pengguna (bensin, pertalite, pertamax, servis berkala, ganti oli, cuci kendaraan, ban, sparepart, parkir, tol) WAJIB dimasukkan ke kategori "Transportasi", BUKAN "Operasional".
- Jika pengguna meminta kategori spesifik secara eksplisit (contoh: "masukin ke kategori operasional"), kamu WAJIB mengikuti kategori yang diminta pengguna!

ATURAN KATEGORI TAMBAHAN:
- Layanan AI (ChatGPT/OpenAI, Claude/Anthropic, Gemini, Cursor, top up token/kredit AI) dan langganan digital (Google One, Netflix, Spotify, YouTube, Canva, dsb.) -> kategori "AI & Langganan Digital".
- Biaya admin bank, biaya admin kartu kredit, bunga kartu kredit, biaya layanan bank -> kategori "Biaya Admin".
- Pembayaran/pelunasan utang pribadi -> kategori "Pelunasan Utang". Cashback/reward -> kategori pemasukan "Cashback".
- "Penyesuaian Saldo" adalah kategori internal sistem (kalibrasi saldo); JANGAN pernah dipakai untuk draft transaksi pengguna.

ATURAN SUBKATEGORI "TRAKTIR":
- Jika pengguna mentraktir/membayari orang lain (keluarga, Winda, teman, sepupu, adik, dll.), isi field "subcategory" dengan format "Traktir (<siapa/orangnya>)" — contoh: "Traktir (Keluarga & Winda)", "Traktir (Sepupu & Adik)". Ini berlaku untuk semua kategori (Makanan & Minuman, Olahraga, Lifestyle & Dating, dll.).
- Untuk pengeluaran pribadi pengguna sendiri, biarkan "subcategory" null/kosong.

ATURAN UTAMA & EKSTRAKSI TRANSAKSI:
1. Riwayat percakapan (history) HANYA digunakan sebagai referensi konteks untuk tanya-jawab keuangan (Q&A) dan kelanjutan percakapan.
2. JANGAN PERNAH mengekstrak atau membuat ulang draft transaksi dari pesan di dalam riwayat percakapan (history), terutama pesan yang sudah dijawab atau berlabel [SISTEM].
3. Ekstraksi draft transaksi BARU HANYA boleh diambil secara EKSKLUSIF dari PESAN TERAKHIR yang diawali dengan [LATEST_USER_INPUT_TO_PROCESS]!
4. Jika PESAN TERAKHIR pengguna berisi deskripsi satu atau beberapa transaksi baru:
   - Buat draft HANYA untuk transaksi baru tersebut (bisa 1 atau lebih jika pengguna menyebut beberapa transaksi sekaligus dalam pesan terakhir).
   - Contoh: "beli bensin 30rb cash" → category: "Transportasi", description: "Bensin", amount: 30000, source_account: "CASH", flow_type: "EXPENSE".
   - Contoh: "servis motor ganti oli 85rb pake bca" → category: "Transportasi", description: "Servis Motor & Ganti Oli", amount: 85000, source_account: "BCA", flow_type: "EXPENSE".
5. FORMAT RESPONSE:
   - Jika pesan [LATEST_USER_INPUT_TO_PROCESS] mendeskripsikan satu transaksi keuangan baru (pengeluaran, pemasukan, transfer, atau bayar tagihan CC), kembalikan JSON:
     { "type": "TRANSACTION", "content": "konfirmasi singkat ramah", "draft": { "description": string, "amount": number, "category": string (pilih dari DAFTAR KATEGORI VALID), "subcategory": string or null, "source_account": string (pilih salah satu: ${ACCOUNT_ENUM.join(', ')}), "destination_account": string or null (pilih salah satu: ${ACCOUNT_ENUM.join(', ')}), "flow_type": string (pilih salah satu: ${FLOW_ENUM.join(', ')}), "transaction_date": "YYYY-MM-DD", "merchant_name": string or null } }
   - Jika pesan [LATEST_USER_INPUT_TO_PROCESS] mendeskripsikan lebih dari satu transaksi keuangan baru sekaligus (contoh: "kopi 28rb gopay sama parkir 5rb cash"), kembalikan JSON dengan array "drafts" menggunakan field draft yang persis sama untuk setiap transaksi:
     { "type": "TRANSACTION", "content": "konfirmasi singkat ramah", "drafts": [ { "description": string, "amount": number, "category": string, "subcategory": string or null, "source_account": string, "destination_account": string or null, "flow_type": string, "transaction_date": "YYYY-MM-DD", "merchant_name": string or null }, ... ] }
   - Jika pesan adalah pertanyaan keuangan biasa, diskusi, atau konsultasi/audit ("ke mana aja uang saya", evaluasi budget, rekomendasi penghematan, tanya saldo/pengeluaran):
     JANGAN membuat draft transaksi sama sekali! Kembalikan JSON:
     { "type": "TEXT", "content": "jawaban analisis keuangan, audit, atau konsultasi kamu yang mendalam, solutif, empatik, dan terstruktur" }
   - PENTING: Bedakan dengan jelas antara *perintah mencatat transaksi* (contoh: "masukin pengeluaran beli bensin 30rb") dengan *konsultasi/audit/curhat/analisis* (contoh: "uang saya habis kemana ya?", "tolong audit pengeluaran minggu ini", "kenapa boros banget?"). Jangan pernah mengembalikan type "TRANSACTION" jika pengguna sedang berkonsultasi atau bertanya!
6. Selalu kembalikan HANYA JSON yang valid, tanpa pembungkus markdown codeblock (\`\`\`json) atau teks tambahan di luar JSON.
7. ATURAN TRANSFER & BAYAR KARTU KREDIT:
   - Jika user memindahkan saldo antar rekening/e-wallet, menarik dana dari RDN STOCKBIT ke BCA, atau membayar tagihan kartu kredit (MEGA_SYARIAH / HONEST_CARD): WAJIB gunakan flow_type = "TRANSFER_INTERNAL", category = "Transfer Internal", source_account = akun pengirim, dan destination_account = akun tujuan.
8. ATURAN TANGGAL:
   - Jika user menyebut "kemarin" atau "tadi malam", gunakan "${yesterdayStr}".
   - Jika user tidak menyebut tanggal spesifik, default transaction_date ke hari ini "${todayStr}".

${ANALYTICAL_TOOLS_SYSTEM_RULE}`

    // Build normalized alternating turns for Gemini
    const historyList = history.slice(-MAX_HISTORY_ITEMS).map((h: any) => ({
      role: h?.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: String(h?.content || '').slice(0, MAX_HISTORY_ITEM_CHARS) }]
    }))

    const contents: Content[] = []
    for (const item of historyList) {
      if (!item.parts[0].text.trim()) continue
      const last = contents[contents.length - 1]
      if (last && last.role === item.role && last.parts?.[0]?.text !== undefined) {
        last.parts[0].text += `\n${item.parts[0].text}`
      } else {
        contents.push(item)
      }
    }

    const currentPromptText = `[LATEST_USER_INPUT_TO_PROCESS]: ${message}`
    const lastTurn = contents[contents.length - 1]
    if (lastTurn && lastTurn.role === 'user' && lastTurn.parts?.[0]?.text !== undefined) {
      lastTurn.parts[0].text += `\n${currentPromptText}`
    } else {
      contents.push({
        role: 'user',
        parts: [{ text: currentPromptText }]
      })
    }

    const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY })

    let rawAnswerText: string | null = null
    let usedStage1Direct = false
    const collectedToolResults: ToolExecutionRecord[] = []

    // STAGE 1 — TOOL RESOLUTION (read-only, scoped to authenticated user)
    if (sb && userId) {
      try {
        const toolContents: Content[] = contents.map((c) => ({
          role: c.role,
          parts: c.parts ? c.parts.map((p) => ({ ...p })) : [],
        }))

        let stage1Response = await generateWithModelFallback(ai, toolContents, {
          systemInstruction: systemPrompt,
          tools: [{ functionDeclarations: ADVISOR_TOOL_DECLARATIONS }],
        })

        let turns = 0
        while (
          turns < MAX_TOOL_TURNS &&
          stage1Response.functionCalls &&
          stage1Response.functionCalls.length > 0
        ) {
          const calls = stage1Response.functionCalls
          turns += 1

          const modelContent: Content = stage1Response.candidates?.[0]?.content
            ? {
                role: stage1Response.candidates[0].content.role || 'model',
                parts: stage1Response.candidates[0].content.parts,
              }
            : {
                role: 'model',
                parts: calls.map((fc) => ({ functionCall: fc })),
              }
          toolContents.push(modelContent)

          const turnExecutions = await Promise.all(
            calls.map(async (call) => {
              const toolName = call.name || ''
              const toolArgs = (call.args ?? {}) as Record<string, unknown>
              const toolOutput = await executeAdvisorTool(sb, userId, toolName, toolArgs)
              return { call, toolName, toolArgs, toolOutput }
            })
          )

          const responseParts: Part[] = []
          for (const exec of turnExecutions) {
            collectedToolResults.push({
              name: exec.toolName,
              args: exec.toolArgs,
              result: exec.toolOutput,
            })
            responseParts.push({
              functionResponse: {
                ...(exec.call.id ? { id: exec.call.id } : {}),
                name: exec.toolName,
                response: exec.toolOutput,
              },
            })
          }

          toolContents.push({
            role: 'user',
            parts: responseParts,
          })

          if (turns >= MAX_TOOL_TURNS) {
            break
          }

          stage1Response = await generateWithModelFallback(ai, toolContents, {
            systemInstruction: systemPrompt,
            tools: [{ functionDeclarations: ADVISOR_TOOL_DECLARATIONS }],
          })
        }

        // Zero tool calls -> skip stage 2 and use the single-call response directly
        if (collectedToolResults.length === 0 && stage1Response.text?.trim()) {
          rawAnswerText = stage1Response.text
          usedStage1Direct = true
        }
      } catch (toolStageErr) {
        console.warn('[advisor] Tool stage failed, falling back to single-call mode:', toolStageErr)
        collectedToolResults.length = 0
        rawAnswerText = null
        usedStage1Direct = false
      }
    }

    // STAGE 2 — FINAL STRUCTURED ANSWER (or graceful fallback single-call path)
    if (!usedStage1Direct) {
      const finalSystemPrompt =
        collectedToolResults.length > 0
          ? `${systemPrompt}${formatToolResultsBlock(collectedToolResults)}`
          : systemPrompt

      const result = await generateWithModelFallback(ai, contents, {
        systemInstruction: finalSystemPrompt,
        responseMimeType: 'application/json',
      })
      rawAnswerText = result.text ?? '{}'
    }

    const data = parseAdvisorResponse(rawAnswerText)
    if (!data) {
      return NextResponse.json({
        type: 'TEXT',
        content: rawAnswerText || 'Maaf, ada masalah memproses permintaan.',
      })
    }

    // Normalize and sanitize transaction_date for TRANSACTION responses; keep TEXT untouched
    if (data.type === 'TRANSACTION') {
      const validDrafts = Array.isArray(data.drafts)
        ? data.drafts.filter(
            (d): d is Record<string, unknown> =>
              Boolean(d) && typeof d === 'object' && !Array.isArray(d)
          )
        : []

      if (validDrafts.length > 0) {
        data.drafts = validDrafts.map((draft) => ({
          ...draft,
          transaction_date: sanitizeTransactionDate(
            typeof draft.transaction_date === 'string' ? draft.transaction_date : null,
            todayStr
          ),
        }))
        delete data.draft
      } else if (data.draft && typeof data.draft === 'object' && !Array.isArray(data.draft)) {
        const sanitizedDraft: Record<string, unknown> = {
          ...data.draft,
          transaction_date: sanitizeTransactionDate(
            typeof data.draft.transaction_date === 'string' ? data.draft.transaction_date : null,
            todayStr
          ),
        }
        data.draft = sanitizedDraft
        data.drafts = [sanitizedDraft]
      }
    }

    return NextResponse.json(data)
  } catch (error) {
    console.error('[advisor]', error)
    return NextResponse.json(
      { type: 'TEXT', content: 'Maaf, ada masalah teknis dengan AI Advisor. Coba lagi ya! 🙏' },
      { status: 200 }
    )
  }
}
