'use client'

import { useState } from 'react'
import type { HealthScoreResult } from '@/lib/financialEngine'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Meter } from '@/components/shared/Meter'
import { cn } from '@/lib/utils'

/** Element id of the card; the profile page links to it on the dashboard. */
export const HEALTH_SCORE_ANCHOR = 'skor-kesehatan'

interface Props {
  /** Output of computeFinancialHealthScore. */
  result: HealthScoreResult
}

const PILLARS: {
  key: keyof HealthScoreResult['breakdown']
  label: string
  max: number
  title: string
  body: string
  tiers?: string[]
}[] = [
  {
    key: 'budgetAdherenceScore',
    label: 'Disiplin anggaran',
    max: 35,
    title: 'Disiplin anggaran (50/30/20)',
    body: 'Menilai alokasi pengeluaran bulanan. Alokasi kebutuhan pokok (Needs) maksimal 50% dan keinginan (Wants) maksimal 30% dari baseline pendapatan. Pengeluaran melebihi batas mengurangi poin secara proporsional.',
  },
  {
    key: 'liquidityScore',
    label: 'Runway kas',
    max: 30,
    title: 'Likuiditas & runway dana darurat',
    body: 'Mengukur ketahanan kas likuid (tabungan & e-wallet) dibagi rata-rata pengeluaran bulanan. Tanpa riwayat pengeluaran bulan sebelumnya, poin dibatasi maksimal 18.',
    tiers: [
      '≥ 6 bulan: 30 poin (sangat aman)',
      '≥ 3 bulan: 24 poin (cukup baik)',
      '≥ 1 bulan: 18 poin (waspada)',
      '< 1 bulan: 4–12 poin (kritis)',
    ],
  },
  {
    key: 'liabilityScore',
    label: 'Beban utang',
    max: 20,
    title: 'Rasio beban utang & kewajiban',
    body: 'Mengukur rasio total liabilitas (kartu kredit + utang pribadi) terhadap 3x baseline bulanan.',
    tiers: [
      'Rasio ≤ 20%: 20 poin (aman)',
      'Rasio > 20–50%: 16 poin',
      'Rasio > 50–80%: 11 poin',
      'Rasio > 80%: 6 poin',
    ],
  },
  {
    key: 'savingsScore',
    label: 'Aset & tabungan',
    max: 15,
    title: 'Akumulasi aset & tabungan',
    body: 'Mengukur total aset aktif di luar saldo rekening dibanding baseline bulanan.',
    tiers: [
      'Nilai aset ≥ 2x baseline: 15 poin',
      'Nilai aset ≥ 1x baseline: 12 poin',
      'Ada aset, tapi < 1x baseline: 8 poin',
      'Belum ada aset: 4 poin',
    ],
  },
]

function getTone(score: number, noData: boolean): { text: string; stroke: string } {
  if (noData) return { text: 'text-muted-foreground', stroke: 'stroke-muted-foreground' }
  if (score >= 60) return { text: 'text-income', stroke: 'stroke-income' }
  if (score >= 40) return { text: 'text-warning', stroke: 'stroke-warning' }
  return { text: 'text-expense', stroke: 'stroke-expense' }
}

/** The score's label in sentence case and its text color, for places that only show the outcome. */
export function getHealthLabel({ score, label }: HealthScoreResult): { text: string; className: string; noData: boolean } {
  const noData = score === 0 && label === 'BELUM ADA DATA'
  return {
    text: label.charAt(0) + label.slice(1).toLowerCase(),
    className: getTone(score, noData).text,
    noData,
  }
}

function getAdvice(score: number, noData: boolean): string {
  if (noData) return 'Catat transaksi atau anggaran pertamamu untuk mulai menghitung skor kesehatan finansial.'
  if (score >= 80) return 'Keuanganmu sangat sehat. Pertahankan disiplin alokasi ini.'
  if (score >= 60) return 'Kondisi cukup stabil. Sisa anggaran aman dan aset terjaga.'
  if (score >= 40) return 'Waspadai pengeluaran tidak terduga dan prioritaskan pelunasan utang.'
  return 'Segera sesuaikan alokasi anggaran dan lunasi kewajiban mendesak.'
}

export function HealthScore({ result }: Props) {
  const [showFormula, setShowFormula] = useState(false)
  const { score, breakdown } = result
  const health = getHealthLabel(result)
  const tone = getTone(score, health.noData)

  return (
    <section
      id={HEALTH_SCORE_ANCHOR}
      aria-labelledby="health-title"
      className="scroll-mt-6 rounded-xl border border-border bg-card p-4 md:p-5"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 id="health-title" className="text-base font-semibold text-foreground">
          Skor kesehatan finansial
        </h2>
        <Button
          type="button"
          variant="ghost"
          onClick={() => setShowFormula(true)}
          className="-my-2 -mr-2 h-11 shrink-0 rounded-lg px-3 text-muted-foreground md:h-9"
        >
          Cara hitung
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
        <div className="flex items-center gap-4 lg:col-span-5">
          <div className="relative h-20 w-20 shrink-0">
            <svg viewBox="0 0 100 100" className="h-20 w-20 rotate-[-135deg]" aria-hidden="true">
              <circle
                cx="50"
                cy="50"
                r="42"
                fill="none"
                className="stroke-muted"
                strokeWidth="7"
                strokeLinecap="round"
                pathLength={360}
                strokeDasharray="270 360"
              />
              {score > 0 && (
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  className={tone.stroke}
                  strokeWidth="7"
                  strokeLinecap="round"
                  pathLength={360}
                  strokeDasharray={`${(score / 100) * 270} 360`}
                />
              )}
            </svg>
            <p className="absolute inset-0 flex items-center justify-center text-2xl font-semibold tabular-nums text-foreground">
              {score}
              <span className="sr-only"> dari 100</span>
            </p>
          </div>
          <div className="min-w-0">
            <p className={cn('text-sm font-semibold', health.className)}>{health.text}</p>
            <p className="mt-1 text-sm text-muted-foreground">{getAdvice(score, health.noData)}</p>
          </div>
        </div>

        <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:col-span-7">
          {PILLARS.map((pillar) => (
            <div key={pillar.key}>
              <div className="mb-2 flex items-baseline justify-between gap-3 text-sm">
                <dt className="text-muted-foreground">{pillar.label}</dt>
                <dd className="shrink-0 font-semibold tabular-nums text-foreground">
                  {breakdown[pillar.key]}
                  <span className="font-normal text-muted-foreground">/{pillar.max}</span>
                </dd>
              </div>
              <Meter value={(breakdown[pillar.key] / pillar.max) * 100} label={pillar.label} />
            </div>
          ))}
        </dl>
      </div>

      <Dialog open={showFormula} onOpenChange={setShowFormula}>
        <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto">
          <DialogHeader className="pr-10">
            <DialogTitle>Cara skor dihitung</DialogTitle>
            <DialogDescription>
              Empat pilar, maksimal 100 poin. Baseline = target bulananmu, atau total anggaran, atau pemasukan bulan ini
              (Rp 5.000.000 bila semuanya belum ada).
            </DialogDescription>
          </DialogHeader>
          <ol className="divide-y divide-border">
            {PILLARS.map((pillar) => (
              <li key={pillar.key} className="py-4 first:pt-0 last:pb-0">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <h3 className="font-semibold text-foreground">{pillar.title}</h3>
                  <span className="shrink-0 tabular-nums text-muted-foreground">Maks {pillar.max}</span>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{pillar.body}</p>
                {pillar.tiers && (
                  <ul className="mt-2 list-disc space-y-0.5 pl-4 text-sm text-muted-foreground">
                    {pillar.tiers.map((tier) => (
                      <li key={tier}>{tier}</li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
        </DialogContent>
      </Dialog>
    </section>
  )
}
