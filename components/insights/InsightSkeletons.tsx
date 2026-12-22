import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

const CARD_CLASS = 'rounded-xl border border-border bg-card p-4 md:p-5'
const HERO_BAR = 'bg-hero-foreground/15'

export function SummarySkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat ringkasan" className="h-full rounded-xl bg-hero p-4 md:p-5">
      <Skeleton className={cn('h-4 w-52', HERO_BAR)} />
      <Skeleton className={cn('mt-3 h-10 w-56', HERO_BAR)} />
      <Skeleton className={cn('mt-3 h-4 w-64 max-w-full', HERO_BAR)} />
      <div className="mt-6 grid grid-cols-3 gap-4 border-t border-hero-foreground/15 pt-4">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className={cn('h-12', HERO_BAR)} />
        ))}
      </div>
    </div>
  )
}

/** A card with a title and a block where the figure or chart will be. */
export function CardSkeleton({ label, bodyClassName = 'h-24' }: { label: string; bodyClassName?: string }) {
  return (
    <div aria-busy="true" aria-label={label} className={cn(CARD_CLASS, 'h-full')}>
      <Skeleton className="h-5 w-44 max-w-full" />
      <Skeleton className={cn('mt-5 w-full rounded-lg', bodyClassName)} />
    </div>
  )
}

export function CategorySkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12" aria-busy="true" aria-label="Memuat kategori">
      <div className={cn(CARD_CLASS, '@container lg:col-span-7')}>
        <Skeleton className="h-5 w-44" />
        <div className="mt-6 flex flex-col gap-6 @lg:flex-row @lg:items-center">
          <div className="mx-auto h-48 w-48 shrink-0 animate-pulse rounded-full border-[26px] border-muted" />
          <div className="flex-1 space-y-4">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-5 w-full" />
            ))}
          </div>
        </div>
      </div>
      <div className={cn(CARD_CLASS, 'lg:col-span-5')}>
        <Skeleton className="h-5 w-36" />
        <Skeleton className="mt-5 h-40 w-full rounded-lg" />
      </div>
    </div>
  )
}
