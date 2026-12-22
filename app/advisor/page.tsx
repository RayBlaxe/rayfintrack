'use client'

import { AdvisorChat } from '@/components/advisor/AdvisorChat'

export default function AdvisorPage() {
  // AppShell gives this page a fixed-height area; the chat scrolls inside it.
  return (
    <div className="flex h-full flex-col overflow-hidden sm:p-4">
      <AdvisorChat />
    </div>
  )
}
