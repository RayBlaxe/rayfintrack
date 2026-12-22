import {
  ArrowLeftRight,
  CalendarDays,
  Coins,
  PiggyBank,
  Receipt,
  Scale,
  Tag,
  type LucideIcon,
} from 'lucide-react'
import type { Learning, LearningId } from '@/lib/insights'

const ICONS: Record<LearningId, LucideIcon> = {
  change: ArrowLeftRight,
  'top-category': Tag,
  bucket: Scale,
  weekday: CalendarDays,
  small: Coins,
  savings: PiggyBank,
  largest: Receipt,
  daily: CalendarDays,
}

export function LearningsCard({ learnings }: { learnings: Learning[] }) {
  return (
    <section aria-labelledby="learnings-title" className="rounded-xl border border-border bg-card p-4 md:p-5">
      <h2 id="learnings-title" className="text-base font-semibold text-foreground">
        Yang bisa kamu pelajari
      </h2>
      <ul className="mt-4 grid grid-cols-1 gap-x-8 gap-y-5 lg:grid-cols-2">
        {learnings.map(({ id, headline, detail }) => {
          const Icon = ICONS[id]
          return (
            <li key={id} className="flex gap-3">
              <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-sm font-semibold tabular-nums text-foreground">{headline}</p>
                <p className="mt-0.5 text-sm tabular-nums text-muted-foreground">{detail}</p>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
