import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { createClient, type User } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { CATEGORY_EMOJI } from '@/lib/constants'
import { SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY } from '@/lib/supabase/config'

async function getAuthUser() {
  const cookieStore = await cookies()
  const sb = createServerClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: () => {}
      }
    }
  )
  const { data: { user } } = await sb.auth.getUser()
  return user
}

function getAdmin() {
  return createClient(
    SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY
  )
}

// GET: Ambil kategori kustom milik pengguna aktif
export async function GET() {
  try {
    const user = await getAuthUser()
    if (!user) {
      return NextResponse.json({ categories: [] })
    }

    const admin = getAdmin()
    const { data, error } = await admin
      .from('user_categories')
      .select('*')
      .eq('user_id', user.id)
      .order('sort_order', { ascending: true })

    if (!error && data) {
      return NextResponse.json({ categories: data })
    }

    const fallbackCategories = user.user_metadata?.custom_categories || []
    return NextResponse.json({ categories: fallbackCategories })
  } catch {
    return NextResponse.json({ categories: [] })
  }
}

interface CategoryFields {
  name: string
  emoji: string
  color: string
  parent_category: string | null
  budget_bucket: string
}

interface CategoryRecord extends CategoryFields {
  id?: string
  user_id?: string
}

const DUPLICATE_NAME_ERROR = 'Kategori dengan nama itu sudah ada. Pakai nama lain.'

/** Projects without the migration have no table; user_metadata is then the only store. */
function isMissingTable(error: { code?: string } | null) {
  return error?.code === '42P01' || error?.code === 'PGRST205'
}

// Backup di user_metadata
async function saveBackup(user: User, categories: CategoryRecord[]) {
  await getAdmin().auth.admin.updateUserById(user.id, {
    user_metadata: {
      ...user.user_metadata,
      custom_categories: categories
    }
  })
}

/**
 * Change an existing category in place, found by `id` (or by its old name when it
 * has none). Its subcategories follow a rename.
 */
async function updateCategory(user: User, id: string, originalName: string, fields: CategoryFields) {
  const admin = getAdmin()
  const backup: CategoryRecord[] = user.user_metadata?.custom_categories || []

  const query = admin.from('user_categories').select('*').eq('user_id', user.id)
  const { data: row, error: findError } = await (id ? query.eq('id', id) : query.eq('name', originalName)).maybeSingle()
  if (findError && !isMissingTable(findError)) throw findError

  const hasTable = !findError
  const current: CategoryRecord | null | undefined = hasTable
    ? row
    : backup.find((c) => (id ? c.id === id : c.name === originalName))
  if (!current) {
    return NextResponse.json(
      { error: 'Kategori yang diubah tidak ditemukan. Muat ulang halaman lalu coba lagi.' },
      { status: 404 }
    )
  }

  const oldName = current.name
  const renamed = fields.name !== oldName
  // A custom category may override a built-in one. The built-in name stays in the
  // list after a rename, so subcategories filed under it stay where they are.
  const overridesBuiltIn = oldName in CATEGORY_EMOJI

  if (renamed && fields.name in CATEGORY_EMOJI) {
    return NextResponse.json({ error: 'Nama itu sudah dipakai kategori bawaan.' }, { status: 409 })
  }
  if (fields.parent_category === oldName || fields.parent_category === fields.name) {
    return NextResponse.json({ error: 'Kategori tidak bisa menjadi induk dirinya sendiri.' }, { status: 400 })
  }

  // Only two levels exist, so a category with subcategories cannot become one.
  if (fields.parent_category && !current.parent_category && !overridesBuiltIn) {
    let hasChildren = backup.some((c) => c.parent_category === oldName)
    if (hasTable) {
      const { data: children, error } = await admin
        .from('user_categories')
        .select('id')
        .eq('user_id', user.id)
        .eq('parent_category', oldName)
        .limit(1)
      if (error) throw error
      hasChildren = children.length > 0
    }
    if (hasChildren) {
      return NextResponse.json(
        { error: 'Kategori ini punya subkategori, jadi tidak bisa dijadikan subkategori.' },
        { status: 400 }
      )
    }
  }

  const movesChildren = renamed && !overridesBuiltIn
  let saved: CategoryRecord = { ...current, ...fields }

  if (hasTable) {
    const { data, error } = await admin
      .from('user_categories')
      .update(fields)
      .eq('user_id', user.id)
      .eq('id', current.id)
      .select()
      .single()
    if (error?.code === '23505') {
      return NextResponse.json({ error: DUPLICATE_NAME_ERROR }, { status: 409 })
    }
    if (error) throw error
    saved = data

    if (movesChildren) {
      const { error: childError } = await admin
        .from('user_categories')
        .update({ parent_category: fields.name })
        .eq('user_id', user.id)
        .eq('parent_category', oldName)
      if (childError) {
        // Put the old name back so the subcategories are not left without a parent.
        await admin.from('user_categories').update({ name: oldName }).eq('user_id', user.id).eq('id', current.id)
        throw childError
      }
    }
  } else if (renamed && backup.some((c) => c.name === fields.name)) {
    return NextResponse.json({ error: DUPLICATE_NAME_ERROR }, { status: 409 })
  }

  await saveBackup(user, [
    ...backup
      .filter((c) => c.name !== oldName && c.name !== saved.name && !(id && c.id === id))
      .map((c) => (movesChildren && c.parent_category === oldName ? { ...c, parent_category: saved.name } : c)),
    saved
  ])

  return NextResponse.json({ category: saved })
}

// POST: Tambah kategori kustom, atau ubah yang sudah ada bila `id` / `original_name` dikirim
export async function POST(request: NextRequest) {
  try {
    const user = await getAuthUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { name, emoji = '📦', color = '#6B7280', parent_category = null, budget_bucket = 'needs' } = body

    if (!name?.trim()) {
      return NextResponse.json({ error: 'Nama kategori wajib diisi' }, { status: 400 })
    }

    const fields: CategoryFields = {
      name: name.trim(),
      emoji: emoji.trim() || '📦',
      color: color.trim() || '#6B7280',
      parent_category: parent_category ? parent_category.trim() : null,
      budget_bucket: ['needs', 'wants', 'savings'].includes(budget_bucket) ? budget_bucket : 'needs'
    }

    const id = typeof body.id === 'string' ? body.id : ''
    const originalName = typeof body.original_name === 'string' ? body.original_name.trim() : ''
    if (id || originalName) {
      return await updateCategory(user, id, originalName, fields)
    }

    const newCategory = { user_id: user.id, ...fields }
    const { data, error } = await getAdmin()
      .from('user_categories')
      .upsert(newCategory, { onConflict: 'user_id,name' })
      .select()
      .single()
    if (error && !isMissingTable(error)) throw error

    const currentCats: CategoryRecord[] = user.user_metadata?.custom_categories || []
    await saveBackup(user, [...currentCats.filter((c) => c.name !== newCategory.name), data || newCategory])

    return NextResponse.json({ category: data || newCategory })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// DELETE: Hapus kategori kustom
export async function DELETE(request: NextRequest) {
  try {
    const user = await getAuthUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const name = searchParams.get('name')
    const id = searchParams.get('id')

    if (!name && !id) {
      return NextResponse.json({ error: 'Name or id is required' }, { status: 400 })
    }

    const admin = getAdmin()
    if (id) {
      await admin.from('user_categories').delete().eq('user_id', user.id).eq('id', id)
    } else if (name) {
      await admin.from('user_categories').delete().eq('user_id', user.id).eq('name', name)
    }

    // Bersihkan di metadata
    const currentCats = user.user_metadata?.custom_categories || []
    const updatedCats = currentCats.filter((c: any) => (id ? c.id !== id : c.name !== name))
    await admin.auth.admin.updateUserById(user.id, {
      user_metadata: {
        ...user.user_metadata,
        custom_categories: updatedCats
      }
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
