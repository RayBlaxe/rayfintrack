'use client'

import { useTheme } from 'next-themes'
import { useEffect, useState } from 'react'
import { Sun, Moon } from 'lucide-react'
import { cn } from '@/lib/utils'

interface ThemeToggleProps {
  className?: string
  size?: 'sm' | 'md' | 'lg'
  showLabel?: boolean
}

const SIZE_CLASS = {
  sm: { height: 'h-8', square: 'w-8', padded: 'px-2' },
  md: { height: 'h-9', square: 'w-9', padded: 'px-2.5' },
  lg: { height: 'h-11', square: 'w-11', padded: 'px-3' },
}

export function ThemeToggle({ className, size = 'md', showLabel = false }: ThemeToggleProps) {
  const { theme, setTheme, resolvedTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const { height, square, padded } = SIZE_CLASS[size]
  const baseClass = cn(
    'inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground',
    height,
    showLabel && mounted ? padded : square,
    className
  )

  // The stored theme is unknown until mount; keep the slot without an icon.
  if (!mounted) {
    return <button type="button" aria-label="Ganti tema" className={baseClass} />
  }

  const isDark = (theme === 'system' ? resolvedTheme : theme) === 'dark'
  const Icon = isDark ? Sun : Moon

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      aria-label={isDark ? 'Beralih ke mode terang' : 'Beralih ke mode gelap'}
      title={isDark ? 'Mode Terang' : 'Mode Gelap'}
      className={baseClass}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
      {showLabel && (
        <span className="text-xs font-medium">{isDark ? 'Mode Terang' : 'Mode Gelap'}</span>
      )}
    </button>
  )
}
