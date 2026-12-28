// lib/constants.ts
import { AccountName, AssetType, BillCycle, BillType } from '@/types'

export const ACCOUNT_LABELS: Record<string, string> = {
  BCA: 'BCA',
  CIMB_NIAGA: 'CIMB Niaga',
  CIMB_OCTO_PAY: 'CIMB OCTO Pay',
  SEABANK: 'SeaBank',
  SHOPEEPAY: 'ShopeePay',
  SPAYLATER: 'SPayLater (Shopee)',
  GOPAY: 'GoPay',
  DANA: 'DANA',
  CASH: 'Tunai',
  MEGA_SYARIAH: 'Kartu Kredit (Mega)',
  HONEST_CARD: 'Kartu Kredit (Honest)',
  KARTU_KREDIT: 'Kartu Kredit',
  STOCKBIT: 'RDN Investasi',
  VOUCHER_MAP: 'Voucher MAP',
  'E-WALLET': 'E-Wallet',
  OTHER: 'Lainnya',
}

export const ACCOUNT_LOGOS: Record<string, string> = {
  BCA: '🏦',
  CIMB_NIAGA: '🏦',
  CIMB_OCTO_PAY: '💳',
  SEABANK: '🌊',
  SHOPEEPAY: '🛍️',
  SPAYLATER: '🧾',
  GOPAY: '🟢',
  DANA: '💙',
  CASH: '💵',
  MEGA_SYARIAH: '💜',
  HONEST_CARD: '🍎',
  STOCKBIT: '📈',
  VOUCHER_MAP: '🎟️',
  'E-WALLET': '📱',
  OTHER: '🏛️',
}

export const ACCOUNT_COLORS: Record<string, string> = {
  BCA: '#005BAA',
  CIMB_NIAGA: '#CC0000',
  CIMB_OCTO_PAY: '#CC0000',
  SEABANK: '#00A0E3',
  SHOPEEPAY: '#EE4D2D',
  SPAYLATER: '#F53D2D',
  GOPAY: '#00AA5B',
  DANA: '#108EE9',
  CASH: '#6B7280',
  MEGA_SYARIAH: '#9333EA',
  HONEST_CARD: '#E11D48',
  STOCKBIT: '#10B981',
  VOUCHER_MAP: '#E11D48',
  'E-WALLET': '#f59e0b',
  OTHER: '#94A3B8',
}

// Legacy name list (kept for compatibility). Prefer isDebtAccountName() from
// lib/bankThemes for new code, because accounts can also be created with custom
// names (e.g. KARTU_KREDIT / "Kartu Kredit BCA").
export const CREDIT_CARD_ACCOUNTS: AccountName[] = ['MEGA_SYARIAH', 'HONEST_CARD', 'SPAYLATER', 'KARTU_KREDIT' as AccountName]

// ── Balance adjustments ───────────────────────────────────────────────────────
/** `raw_prompt` of the entries written by wallet balance calibration. */
export const BALANCE_ADJUSTMENT_MARKER = '[Kalibrasi Saldo]'
/** Category the calibration entries are booked under. */
export const BALANCE_ADJUSTMENT_CATEGORY = 'Penyesuaian Saldo'

/** Written by the app itself; never offered in a category picker or to the AI. */
export const INTERNAL_CATEGORIES: string[] = [BALANCE_ADJUSTMENT_CATEGORY]

/**
 * A calibration entry corrects a wallet balance; no money was earned or spent.
 * It moves the balance and shows in transaction history, but is left out of
 * income, expense and budget figures.
 */
export function isBalanceAdjustment(t: { raw_prompt?: string | null; category?: string | null }): boolean {
  return t.raw_prompt === BALANCE_ADJUSTMENT_MARKER || t.category === BALANCE_ADJUSTMENT_CATEGORY
}

/** The rows that count in reports. */
export function excludeBalanceAdjustments<T extends { raw_prompt?: string | null; category?: string | null }>(
  rows: T[]
): T[] {
  return rows.filter((t) => !isBalanceAdjustment(t))
}

// ── Category emojis ───────────────────────────────────────────────────────────
export const CATEGORY_EMOJI: Record<string, string> = {
  'Makanan & Minuman': '🍜',
  'Transportasi': '🚗',
  'Belanja': '🛍️',
  'Belanja Online': '🛒',
  'Hiburan': '🎮',
  'AI & Langganan Digital': '🤖',
  'Kesehatan': '💊',
  'Pendidikan': '📚',
  'Tagihan & Utilitas': '💡',
  'Investasi': '📈',
  'Tabungan': '🏦',
  'Pemasukan': '💰',
  'Transfer': '↔️',
  'Transfer Internal': '🔄',
  'Gaji': '💼',
  'Freelance': '💻',
  'Bisnis': '🏢',
  'Cashback': '💵',
  'Asuransi': '🛡️',
  'Olahraga': '🏋️',
  'Perawatan Diri': '💆',
  'Rumah Tangga': '🏠',
  'Elektronik': '📱',
  'Pakaian': '👕',
  'Hadiah & Donasi': '🎁',
  'Perjalanan': '✈️',
  'Cicilan': '💳',
  'Pelunasan Utang': '💸',
  'Biaya Admin': '🏦',
  'Operasional': '⚙️',
  'Komitmen Keluarga': '👨‍👩‍👧',
  'Lifestyle & Dating': '💃',
  [BALANCE_ADJUSTMENT_CATEGORY]: '⚖️',
  'Lainnya': '📦',
}

// ── Category colors (for charts) ─────────────────────────────────────────────
export const CATEGORY_COLORS: Record<string, string> = {
  'Makanan & Minuman': '#FF6B6B',
  'Transportasi': '#4ECDC4',
  'Belanja': '#45B7D1',
  'Belanja Online': '#38BDF8',
  'Hiburan': '#96CEB4',
  'AI & Langganan Digital': '#8B5CF6',
  'Kesehatan': '#FFEAA7',
  'Pendidikan': '#DDA0DD',
  'Tagihan & Utilitas': '#98D8C8',
  'Investasi': '#CCFF00',
  'Tabungan': '#98FB98',
  'Pemasukan': '#87CEEB',
  'Transfer': '#D3D3D3',
  'Transfer Internal': '#C0C0C0',
  'Gaji': '#7BC8A4',
  'Freelance': '#A78BFA',
  'Bisnis': '#F4A460',
  'Cashback': '#34D399',
  'Asuransi': '#B0C4DE',
  'Olahraga': '#FF8C00',
  'Perawatan Diri': '#FFB6C1',
  'Rumah Tangga': '#DEB887',
  'Elektronik': '#778899',
  'Pakaian': '#20B2AA',
  'Hadiah & Donasi': '#FF69B4',
  'Perjalanan': '#00CED1',
  'Cicilan': '#FF4500',
  'Pelunasan Utang': '#E879F9',
  'Biaya Admin': '#A8A29E',
  'Operasional': '#6366F1',
  'Komitmen Keluarga': '#F472B6',
  'Lifestyle & Dating': '#FB923C',
  [BALANCE_ADJUSTMENT_CATEGORY]: '#64748B',
  'Lainnya': '#94A3B8',
}

// ── 50/30/20 rule category buckets ───────────────────────────────────────────
export const NEEDS_CATEGORIES: string[] = [
  'Makanan & Minuman',
  'Transportasi',
  'Tagihan & Utilitas',
  'Kesehatan',
  'Asuransi',
  'Rumah Tangga',
  'Pendidikan',
  'Cicilan',
  'Pelunasan Utang',
  'Biaya Admin',
  'Operasional',
  'Komitmen Keluarga',
]

/** Categories that only make sense for INCOME transactions. */
export const INCOME_CATEGORIES: string[] = ['Pemasukan', 'Gaji', 'Freelance', 'Bisnis', 'Cashback']

/** Categories used for internal wallet transfers. */
export const TRANSFER_CATEGORIES: string[] = ['Transfer Internal', 'Transfer']

/** Upper bound accepted for a single transaction amount (IDR). */
export const MAX_TRANSACTION_AMOUNT = 9_999_999_999_999

export const WANTS_CATEGORIES: string[] = [
  'Belanja',
  'Belanja Online',
  'Hiburan',
  'AI & Langganan Digital',
  'Olahraga',
  'Perawatan Diri',
  'Elektronik',
  'Pakaian',
  'Perjalanan',
  'Hadiah & Donasi',
  'Lifestyle & Dating',
  'Lainnya',
]

// ── Goal categories ───────────────────────────────────────────────────────────
export const GOAL_CATEGORY_EMOJI: Record<string, string> = {
  EMERGENCY: '🛡️',
  ASSET: '🏠',
  DREAM: '✨',
  EDUCATION: '🎓',
  TRAVEL: '✈️',
  OTHER: '🎯',
}

export const GOAL_CATEGORY_LABELS: Record<string, string> = {
  EMERGENCY: 'Dana Darurat',
  ASSET: 'Aset / Properti',
  DREAM: 'Impian',
  EDUCATION: 'Pendidikan',
  TRAVEL: 'Perjalanan',
  OTHER: 'Lainnya',
}

// ── Asset types ───────────────────────────────────────────────────────────────
export const ASSET_TYPE_LABELS: Record<AssetType, string> = {
  SAHAM: 'Saham',
  INVESTASI: 'Investasi',
  LIKUID: 'Kas & deposito',
  TETAP: 'Aset tetap',
}

/** Select options in the asset forms: the label plus examples. */
export const ASSET_TYPE_OPTION_LABELS: Record<AssetType, string> = {
  SAHAM: 'Saham (portofolio saham)',
  INVESTASI: 'Investasi (reksadana, kripto, emas)',
  LIKUID: 'Kas & deposito',
  TETAP: 'Aset tetap (elektronik, kendaraan, properti)',
}

/** Display order for assets on the Wallets page and in the asset forms. */
export const ASSET_TYPE_ORDER: AssetType[] = ['SAHAM', 'INVESTASI', 'LIKUID', 'TETAP']

// ── Dashboard menu grid items ─────────────────────────────────────────────────
export const MENU_ITEMS: { icon: string; label: string; href: string }[] = [
  { icon: '📊', label: 'Transaksi', href: '/transactions' },
  { icon: '💰', label: 'Budget', href: '/budgets' },
  { icon: '🧾', label: 'Tagihan', href: '/bills' },
  { icon: '🏦', label: 'Dompet', href: '/wallets' },
  { icon: '🎯', label: 'Goals', href: '/goals' },
  { icon: '📷', label: 'Scan Struk', href: '/scanner' },
  { icon: '🤖', label: 'AI Advisor', href: '/advisor' },
  { icon: '👤', label: 'Profil', href: '/profile' },
  { icon: '💡', label: 'Insights', href: '/insights' },
]

export const DEFAULT_AI_RULES = `Pengeluaran terkait kendaraan dan transportasi (bensin, servis, ganti oli, cuci kendaraan, tol, parkir) selalu dimasukkan ke kategori "Transportasi", bukan "Operasional".
Layanan AI (ChatGPT/OpenAI, Claude/Anthropic, Gemini, Cursor, top up token/kredit AI) dan langganan digital (Google One, Netflix, Spotify, YouTube, Canva, dsb.) selalu dimasukkan ke kategori "AI & Langganan Digital".
Biaya admin bank, biaya admin kartu kredit, bunga kartu kredit, dan biaya layanan bank selalu dimasukkan ke kategori "Biaya Admin".
Cashback atau reward masuk ke kategori pemasukan "Cashback".
Pembayaran atau pelunasan utang pribadi selalu dimasukkan ke kategori "Pelunasan Utang".
Jika saya mentraktir/membayari orang lain (keluarga, Winda, teman, sepupu, adik, dll.), isi subkategori dengan format "Traktir (<siapa/orangnya>)" — misal "Traktir (Keluarga & Winda)". Pengeluaran pribadi biarkan subkategorinya kosong.
Jika saya menyebutkan instruksi kategori khusus secara langsung dalam percakapan, selalu patuhi kategori yang saya minta.`

// ── Langganan & Tagihan (Recurring Bills) ─────────────────────────────────────

/**
 * Category used when a paid bill is written to the transaction ledger.
 * Always a real expense category from CATEGORY_EMOJI so the transaction shows
 * its emoji and is bucketed in the 50/30/20 split (bills were previously saved
 * as "Tagihan"/"Langganan", which are not real categories).
 */
export function billDefaultTransactionCategory(billType: BillType): string {
  switch (billType) {
    case 'SUBSCRIPTION':
      return 'AI & Langganan Digital'
    case 'CREDIT_CARD':
    case 'PAY_LATER':
    case 'LOAN':
      return 'Cicilan'
    case 'INSURANCE':
      return 'Asuransi'
    default:
      return 'Tagihan & Utilitas'
  }
}

export const BILL_TYPE_META: Record<
  BillType,
  { label: string; icon: string; color: string }
> = {
  UTILITY: {
    label: 'Tagihan Rutin',
    icon: '⚡',
    color: '#F59E0B',
  },
  TELECOM: {
    label: 'Telekomunikasi',
    icon: '📶',
    color: '#0EA5E9',
  },
  SUBSCRIPTION: {
    label: 'Langganan',
    icon: '🎬',
    color: '#8B5CF6',
  },
  CREDIT_CARD: {
    label: 'Kartu Kredit',
    icon: '💳',
    color: '#E11D48',
  },
  PAY_LATER: {
    label: 'Pay Later',
    icon: '🛍️',
    color: '#EA580C',
  },
  INSURANCE: {
    label: 'Asuransi',
    icon: '🛡️',
    color: '#10B981',
  },
  LOAN: {
    label: 'Pinjaman',
    icon: '🏦',
    color: '#6366F1',
  },
  OTHER: {
    label: 'Lainnya',
    icon: '📦',
    color: '#64748B',
  },
}

export const BILL_CYCLE_LABELS: Record<BillCycle, string> = {
  WEEKLY: 'Mingguan',
  MONTHLY: 'Bulanan',
  QUARTERLY: '3 Bulanan',
  SEMIANNUAL: '6 Bulanan',
  YEARLY: 'Tahunan',
  ONE_TIME: 'Sekali Bayar',
}

export interface BillPreset {
  name: string
  provider: string
  bill_type: BillType
  cycle: BillCycle
}

export const BILL_PRESETS: BillPreset[] = [
  { name: 'PLN Pascabayar', provider: 'PLN', bill_type: 'UTILITY', cycle: 'MONTHLY' },
  { name: 'PDAM', provider: 'PDAM', bill_type: 'UTILITY', cycle: 'MONTHLY' },
  { name: 'IndiHome', provider: 'IndiHome', bill_type: 'TELECOM', cycle: 'MONTHLY' },
  { name: 'Telkomsel Halo', provider: 'Telkomsel', bill_type: 'TELECOM', cycle: 'MONTHLY' },
  { name: 'Kartu Kredit BCA', provider: 'BCA', bill_type: 'CREDIT_CARD', cycle: 'MONTHLY' },
  { name: 'Shopee PayLater', provider: 'Shopee', bill_type: 'PAY_LATER', cycle: 'MONTHLY' },
  { name: 'GoPay Later', provider: 'GoPay', bill_type: 'PAY_LATER', cycle: 'MONTHLY' },
  { name: 'Kredivo', provider: 'Kredivo', bill_type: 'PAY_LATER', cycle: 'MONTHLY' },
  { name: 'BPJS Kesehatan', provider: 'BPJS', bill_type: 'INSURANCE', cycle: 'MONTHLY' },
  { name: 'Netflix', provider: 'Netflix', bill_type: 'SUBSCRIPTION', cycle: 'MONTHLY' },
  { name: 'Spotify', provider: 'Spotify', bill_type: 'SUBSCRIPTION', cycle: 'MONTHLY' },
  { name: 'YouTube Premium', provider: 'YouTube', bill_type: 'SUBSCRIPTION', cycle: 'MONTHLY' },
  { name: 'iCloud+', provider: 'Apple iCloud', bill_type: 'SUBSCRIPTION', cycle: 'MONTHLY' },
]
