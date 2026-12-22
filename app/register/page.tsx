'use client'

import { useState, Suspense } from 'react'
import { Loader2 } from 'lucide-react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { AuthCard } from '@/components/auth/AuthCard'
import { FIELD_CLASS, FormError, FormField } from '@/components/shared/FormDialog'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { friendlyTransactionError } from '@/lib/errorMessages'
import { getSupabaseClient } from '@/lib/supabase/client'

function RegisterForm() {
  const searchParams = useSearchParams()
  const initialUsername = searchParams.get('username') || ''
  
  const [username, setUsername] = useState(initialUsername)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [inviteCode, setInviteCode] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [step, setStep] = useState(1)
  const router = useRouter()

  const supabase = getSupabaseClient()

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!username.trim()) {
      setError('Masukkan username terlebih dahulu')
      return
    }

    if (!password) {
      setError('Password wajib diisi')
      return
    }

    if (password.length < 6) {
      setError('Password minimal 6 karakter')
      return
    }

    if (password !== confirmPassword) {
      setError('Konfirmasi password tidak cocok')
      return
    }
    
    setIsLoading(true)
    setError('')
    
    const formattedUsername = username.trim().toLowerCase()
    const email = `${formattedUsername}@rayfin.local`

    try {
      // 1. Daftar hanya lewat Server API — di sanalah ALLOW_REGISTRATION / INVITE_CODE dicek.
      setStep(2)
      const trimmedInvite = inviteCode.trim()
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          password,
          username: formattedUsername,
          ...(trimmedInvite ? { inviteCode: trimmedInvite } : {}),
        })
      })
      const data = await res.json().catch(() => null)
      if (!res.ok || !data?.user?.id) {
        const apiError = typeof data?.error === 'string' ? data.error : ''
        if (/already (been )?registered/i.test(apiError)) {
          throw new Error('Username sudah terdaftar. Silakan masuk lewat halaman login.')
        }
        throw new Error(apiError || 'Gagal membuat akun. Coba lagi.')
      }

      // 2. Langsung Login agar mendapat sesi di browser
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      })
      if (signInError) throw signInError

      const activeUserId: string = data.user.id

      // 3. Pastikan row di profiles ada
      if (activeUserId) {
        await supabase.from('profiles').upsert({
          id: activeUserId,
          username: formattedUsername,
          email,
          created_at: new Date().toISOString()
        })
      }

      // 4. Seed Default Accounts
      setStep(3)
      if (activeUserId) {
        const defaultAccounts = ['BCA', 'CASH', 'GOPAY', 'SHOPEEPAY', 'DANA', 'OTHER']
        const accountsToInsert = defaultAccounts.map(name => ({
          user_id: activeUserId,
          account_name: name,
          current_balance: 0
        }))

        const { error: seedError } = await supabase
          .from('accounts')
          .insert(accountsToInsert)
        
        if (seedError && seedError.code !== '23505') {
          console.error('Seed Error:', seedError)
        }
      }

      router.push('/')
      router.refresh()
    } catch (err: any) {
      if (err.message?.includes('supabaseKey')) {
        setError('Konfigurasi Supabase telah diperbarui. Harap restart terminal dev server Anda (Ctrl+C lalu bun dev / npm run dev) dan coba lagi.')
      } else {
        setError(friendlyTransactionError(err, 'Gagal mendaftar'))
      }
      setIsLoading(false)
      setStep(1)
    }
  }

  return (
    <form onSubmit={handleRegister} className="space-y-4">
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
          placeholder="Minimal 6 karakter"
          autoComplete="new-password"
          className={FIELD_CLASS}
          required
        />
      </FormField>

      <FormField label="Konfirmasi password">
        <input
          name="confirm_password"
          type="password"
          value={confirmPassword}
          onChange={(e) => {
            setConfirmPassword(e.target.value)
            if (error) setError('')
          }}
          placeholder="Ulangi password"
          autoComplete="new-password"
          className={FIELD_CLASS}
          required
        />
      </FormField>

      <FormField label="Kode undangan">
        <input
          name="invite_code"
          type="text"
          value={inviteCode}
          onChange={(e) => {
            setInviteCode(e.target.value)
            if (error) setError('')
          }}
          placeholder="Isi jika kamu punya kode undangan"
          autoComplete="off"
          className={FIELD_CLASS}
        />
      </FormField>

      <FormError message={error} />

      <Button type="submit" disabled={isLoading} className="h-11 w-full rounded-lg shadow-none">
        {isLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        {!isLoading ? 'Buat akun' : step === 3 ? 'Menyiapkan buku kas...' : 'Mendaftarkan akun...'}
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        Sudah punya akun?{' '}
        <Link href="/login" className="font-semibold text-primary underline-offset-4 hover:underline">
          Masuk di sini
        </Link>
      </p>
    </form>
  )
}

function RegisterFormSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Memuat formulir">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="space-y-1.5">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-11 w-full rounded-lg" />
        </div>
      ))}
      <Skeleton className="h-11 w-full rounded-lg" />
    </div>
  )
}

export default function RegisterPage() {
  return (
    <AuthCard title="Buat akun" description="Username ini jadi identitas buku kasmu dan dipakai untuk masuk.">
      <Suspense fallback={<RegisterFormSkeleton />}>
        <RegisterForm />
      </Suspense>
    </AuthCard>
  )
}
