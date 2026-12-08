import { timingSafeEqual } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } from '@/lib/supabase/config'

const REGISTRATION_FORBIDDEN_MESSAGE = 'Registrasi akun baru saat ini tidak diizinkan.'

function isMatchingInviteCode(provided: string, expected: string): boolean {
  if (!provided || !expected) return false
  const providedBuf = Buffer.from(provided, 'utf8')
  const expectedBuf = Buffer.from(expected, 'utf8')
  if (providedBuf.length !== expectedBuf.length) return false
  return timingSafeEqual(providedBuf, expectedBuf)
}

export async function POST(request: NextRequest) {
  try {
    let body: Record<string, unknown>
    try {
      body = (await request.json()) as Record<string, unknown>
    } catch {
      return NextResponse.json({ error: 'Format data registrasi tidak valid.' }, { status: 400 })
    }

    const allowRegistration = process.env.ALLOW_REGISTRATION === 'true'
    const configuredInviteCode = process.env.INVITE_CODE?.trim() ?? ''
    const rawInvite =
      typeof body.inviteCode === 'string'
        ? body.inviteCode
        : typeof body.invite_code === 'string'
          ? body.invite_code
          : ''
    const hasValidInvite = isMatchingInviteCode(rawInvite.trim(), configuredInviteCode)

    if (!allowRegistration && !hasValidInvite) {
      return NextResponse.json({ error: REGISTRATION_FORBIDDEN_MESSAGE }, { status: 403 })
    }

    const email = typeof body.email === 'string' ? body.email : ''
    const password = typeof body.password === 'string' ? body.password : ''
    const username = typeof body.username === 'string' ? body.username : ''

    if (!email || !password || !username) {
      return NextResponse.json({ error: 'Data registrasi tidak lengkap' }, { status: 400 })
    }

    const formattedUsername = username.trim().toLowerCase()

    // Gunakan Service Role Key untuk bypass Email Confirmation
    const supabaseAdmin = createClient(
      SUPABASE_URL,
      SUPABASE_SERVICE_ROLE_KEY
    )

    // 1. Buat user langsung terverifikasi (email_confirm: true)
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { username: formattedUsername }
    })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    if (data?.user) {
      // 2. Insert row ke tabel profiles
      const { error: profileError } = await supabaseAdmin
        .from('profiles')
        .upsert({
          id: data.user.id,
          username: formattedUsername,
          email,
          created_at: new Date().toISOString()
        })

      if (profileError) {
        console.error('Failed to create profile row:', profileError.message)
      }
    }

    return NextResponse.json({ user: data.user }, { status: 200 })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal Server Error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
