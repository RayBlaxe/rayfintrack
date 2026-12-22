import {
  ArrowLeftRight,
  Bot,
  Brain,
  Camera,
  FolderTree,
  LayoutDashboard,
  Lightbulb,
  PieChart,
  ReceiptText,
  Target,
  User,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  href: string
  label: string
  icon: LucideIcon
}

export interface NavGroup {
  label: string
  items: NavItem[]
}

/** Primary destinations, in the order the sidebar shows them. */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Harian',
    items: [
      { href: '/', label: 'Dashboard', icon: LayoutDashboard },
      { href: '/transactions', label: 'Transaksi', icon: ArrowLeftRight },
      { href: '/wallets', label: 'Dompet', icon: Wallet },
    ],
  },
  {
    label: 'Rencana',
    items: [
      { href: '/budgets', label: 'Anggaran', icon: PieChart },
      { href: '/bills', label: 'Tagihan', icon: ReceiptText },
      { href: '/goals', label: 'Target', icon: Target },
    ],
  },
  {
    label: 'Analisis',
    items: [
      { href: '/insights', label: 'Insights', icon: Lightbulb },
      { href: '/advisor', label: 'Advisor', icon: Bot },
    ],
  },
]

/** Capture shortcut: an input method, not a section, so it sits beside "Catat". */
export const SCANNER_NAV_ITEM: NavItem = { href: '/scanner', label: 'Scan struk', icon: Camera }

/** Profile & settings, pinned to the bottom of the sidebar. */
export const ACCOUNT_NAV_GROUP: NavGroup = {
  label: 'Akun',
  items: [
    { href: '/profile', label: 'Profil', icon: User },
    { href: '/settings/categories', label: 'Kategori', icon: FolderTree },
    { href: '/settings/ai-rules', label: 'Aturan AI', icon: Brain },
  ],
}

/** Destinations with their own slot in the mobile dock. */
export const DOCK_HREFS = ['/', '/transactions', '/wallets']

/** Everything the dock has no room for, shown in the "Lainnya" sheet. */
export const MORE_NAV_GROUPS: NavGroup[] = [
  ...NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !DOCK_HREFS.includes(item.href)),
  })).filter((group) => group.items.length > 0),
  { label: 'Akun & alat', items: [SCANNER_NAV_ITEM, ...ACCOUNT_NAV_GROUP.items] },
]

export function isNavItemActive(pathname: string, href: string): boolean {
  return pathname === href || (href !== '/' && pathname.startsWith(`${href}/`))
}
