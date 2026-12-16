'use client'

import { AdvisorChat } from '@/components/advisor/AdvisorChat'

export default function AdvisorPage() {
  return (
    <div className="flex flex-col h-[100dvh] overflow-hidden bg-slate-50 dark:bg-[#090D16] sm:p-4">
      <AdvisorChat />
    </div>
  )
}
