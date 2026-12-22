'use client'

import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { AuthCard } from '@/components/auth/AuthCard'
import { FIELD_CLASS, FormError, FormField } from '@/components/shared/FormDialog'
import { Button } from '@/components/ui/button'
import { friendlyTransactionError } from '@/lib/errorMessages'
import { getSupabaseClient } from '@/lib/supabase/client'

export default function LoginPage() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()

  const supabase = getSupabaseClient()

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!username.trim()) {
      setError('Masukkan username terlebih dahulu')
      return
    }
    if (!password) {
      setError('Masukkan password terlebih dahulu')
      return
    }

    setIsLoading(true)
    setError('')

    const formattedUsername = username.trim().toLowerCase()
    const email = `${formattedUsername}@rayfin.local`

    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (signInError) {
        if (signInError.message.includes('Invalid login credentials')) {
          setError('Username atau password salah.')
        } else {
          setError(friendlyTransactionError(signInError, 'Gagal login'))
        }
        setIsLoading(false)
        return
      }

      router.push('/')
      router.refresh()
    } catch (err) {
      setError(friendlyTransactionError(err, 'Gagal login'))
      setIsLoading(false)
    }
  }

  return (
    <AuthCard title="Masuk" description="Pakai username dan password akunmu.">
      <form onSubmit={handleLogin} className="space-y-4">
        <FormField label="Username">
          <input
            name="username"
            type="text"
            value={username}
            onChange={(e) => {
              setUsername(e.target.value)
              if (error) setError('')
            }}
            placeholder="Contoh: alex"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            className={FIELD_CLASS}
            autoFocus
            required
          />
        </FormField>

        <FormField label="Password">
          <input
            name="password"
            type="password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
              if (error) setError('')
            }}
            placeholder="Masukkan password"
            autoComplete="current-password"
            className={FIELD_CLASS}
            required
          />
        </FormField>

        <FormError message={error} />

        <Button type="submit" disabled={isLoading} className="h-11 w-full rounded-lg shadow-none">
          {isLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {isLoading ? 'Memproses...' : 'Masuk'}
        </Button>
      </form>
    </AuthCard>
  )
}
