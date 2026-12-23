import { NextRequest, NextResponse } from 'next/server'
import { GoogleGenAI } from '@google/genai'
import { GEMINI_API_KEY } from '@/lib/supabase/config'
import { getSupabaseServer } from '@/lib/supabase/server'
import { sanitizeTransactionDate } from '@/lib/formatters'

const ACCOUNT_ENUM = ['BCA','CIMB_NIAGA','CIMB_OCTO_PAY','SEABANK','SHOPEEPAY','GOPAY','DANA','CASH','MEGA_SYARIAH','HONEST_CARD','STOCKBIT','VOUCHER_MAP','E-WALLET','OTHER']
const CATEGORY_ENUM = [
  'Makanan & Minuman','Transportasi','Belanja','Belanja Online','Hiburan','Kesehatan',
  'Pendidikan','Tagihan & Utilitas','Rumah Tangga','Asuransi','Olahraga','Perawatan Diri',
  'Elektronik','Pakaian','Hadiah & Donasi','Perjalanan','Cicilan','Operasional',
  'Komitmen Keluarga','Lifestyle & Dating','AI & Langganan Digital','Biaya Admin',
  'Pelunasan Utang','Investasi','Tabungan','Lainnya',
]

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
])
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024

export async function POST(request: NextRequest) {
  try {
    const supabase = await getSupabaseServer()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const formData = await request.formData()
    const rawFile = formData.get('image')
    if (!rawFile || !(rawFile instanceof File)) {
      return NextResponse.json({ error: 'No image provided' }, { status: 400 })
    }

    const mimeType = (rawFile.type || '').toLowerCase()
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      return NextResponse.json(
        { error: 'Format gambar tidak didukung. Gunakan JPG, PNG, WEBP, atau HEIC.' },
        { status: 400 }
      )
    }

    if (rawFile.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: 'Ukuran gambar melebihi batas maksimal 5MB.' },
        { status: 413 }
      )
    }

    const bytes = await rawFile.arrayBuffer()
    if (bytes.byteLength > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: 'Ukuran gambar melebihi batas maksimal 5MB.' },
        { status: 413 }
      )
    }

    const base64 = Buffer.from(bytes).toString('base64')

    const now = new Date()
    const todayStr = now.toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' })

    const prompt = `Analisis struk/nota ini dan ekstrak informasi transaksi.
Hari ini adalah: ${todayStr}.
Kembalikan HANYA JSON dengan struktur:
{
  "merchant_name": string or null,
  "amount": number (total yang dibayar, tanpa simbol mata uang),
  "category": string (pilih dari: ${CATEGORY_ENUM.join(', ')}),
  "transaction_date": string (format YYYY-MM-DD, gunakan tanggal struk jika tertera dengan jelas, jika tidak tertera atau buram gunakan "${todayStr}"),
  "description": string (deskripsi singkat transaksi),
  "source_account": string (tebak metode bayar: ${ACCOUNT_ENUM.join(', ')}, default OTHER),
  "confidence": string (HIGH jika semua jelas, MEDIUM jika ada tebakan, LOW jika tidak yakin)
}
Jika bukan struk/nota, kembalikan { "error": "Bukan struk yang valid" }.`

    const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY })
    const result = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: [{
        role: 'user',
        parts: [
          { inlineData: { mimeType, data: base64 } },
          { text: prompt },
        ],
      }],
      config: { responseMimeType: 'application/json' },
    })

    const text = result.text ?? ''
    let data: any
    try {
      // Gemini sometimes wraps JSON in a markdown fence despite the config.
      const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
      data = JSON.parse(cleaned || '{}')
    } catch {
      return NextResponse.json(
        { error: 'Gagal membaca struk. Coba foto ulang dengan pencahayaan lebih terang dan struk terlihat utuh.' },
        { status: 422 }
      )
    }

    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return NextResponse.json(
        { error: 'Gagal membaca struk. Coba foto ulang dengan pencahayaan lebih terang dan struk terlihat utuh.' },
        { status: 422 }
      )
    }

    if (typeof data.error === 'string' && data.error) {
      return NextResponse.json({ error: data.error }, { status: 422 })
    }

    // Normalize a partial/empty model response so the client never crashes.
    const rawAmount = typeof data.amount === 'string'
      ? Number(data.amount.replace(/[^\d.,-]/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.'))
      : Number(data.amount)
    data.amount = Number.isFinite(rawAmount) && rawAmount > 0 ? rawAmount : 0
    data.merchant_name = typeof data.merchant_name === 'string' ? data.merchant_name : null
    data.description = typeof data.description === 'string' ? data.description : ''
    data.category = typeof data.category === 'string' && data.category ? data.category : 'Lainnya'
    data.confidence = data.confidence === 'HIGH' || data.confidence === 'MEDIUM' ? data.confidence : 'LOW'
    data.transaction_date = sanitizeTransactionDate(
      typeof data.transaction_date === 'string' ? data.transaction_date : null,
      todayStr
    )

    if (Array.isArray(data.drafts)) {
      data.drafts = data.drafts.map((draft: Record<string, unknown>) =>
        draft && typeof draft === 'object'
          ? {
              ...draft,
              transaction_date: sanitizeTransactionDate(
                typeof draft.transaction_date === 'string' ? draft.transaction_date : null,
                todayStr
              ),
            }
          : draft
      )
    }

    return NextResponse.json(data)
  } catch (error) {
    console.error('[scan-receipt]', error)
    return NextResponse.json(
      { error: 'Terjadi kendala saat memindai struk. Coba lagi beberapa saat.' },
      { status: 500 }
    )
  }
}
