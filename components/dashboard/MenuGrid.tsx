'use client'

import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { MENU_ITEMS } from '@/lib/constants'

// Items already reachable from the mobile floating dock — don't repeat them.
const DOCK_HREFS = new Set(['/transactions', '/wallets', '/profile'])

/**
 * Secondary shortcut grid on the dashboard. Mobile/tablet only — on desktop
 * (lg+) every destination is always available in the sidebar.
 */
export function MenuGrid() {
  const router = useRouter()
  const items = MENU_ITEMS.filter((item) => !DOCK_HREFS.has(item.href))

  return (
    <div className="px-5 lg:hidden">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
        Menu lainnya
      </p>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
        {items.map((item, i) => (
          <motion.button
            key={item.label}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.04 * i, duration: 0.25 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => router.push(item.href)}
            className="flex flex-col items-center gap-1.5 py-1.5 group"
          >
            <div className="h-12 w-12 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center justify-center text-xl group-hover:border-emerald-500/50 group-hover:bg-emerald-50/50 dark:group-hover:bg-emerald-950/30 transition-all">
              {item.icon}
            </div>
            <span className="text-slate-700 dark:text-slate-300 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 text-[11px] font-semibold text-center leading-tight transition-colors">
              {item.label}
            </span>
          </motion.button>
        ))}
      </div>
    </div>
  )
}
