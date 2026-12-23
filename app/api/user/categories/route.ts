import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { createClient, type User } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { CATEGORY_EMOJI, INTERNAL_CATEGORIES } from '@/lib/constants'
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

/** A column of the user's records that stores a category by name. */
interface NameColumn {
  table: 'transactions' | 'budgets'
  column: 'category' | 'subcategory'
  /** Only rows filed under this category; used for subcategories. */
  under?: string
}

/** Rows per update, small enough for their ids to fit in the request URL. */
const ID_CHUNK = 100

/**
 * Move every record from `oldName` to `newName`. All or nothing: when one write
 * fails, the rows already moved are put back and the error is thrown.
 */
async function renameInRecords(userId: string, columns: NameColumn[], oldName: string, newName: string) {
  const admin = getAdmin()
  const moved: (NameColumn & { ids: string[] })[] = []

  const write = async ({ table, column }: NameColumn, ids: string[], name: string) => {
    const { error } = await admin.from(table).update({ [column]: name }).eq('user_id', userId).in('id', ids)
    if (error) throw error
  }

  try {
    for (const target of columns) {
      // Ids are read first: rows already using the new name must stay put on a revert.
      const ids: string[] = []
      for (;;) {
        let query = admin.from(target.table).select('id').eq('user_id', userId).eq(target.column, oldName)
        if (target.under) query = query.eq('category', target.under)
        const { data, error } = await query.order('id').range(ids.length, ids.length + 999)
        if (error) throw error
        if (data.length === 0) break
        ids.push(...data.map((r) => r.id as string))
      }
      for (let from = 0; from < ids.length; from += ID_CHUNK) {
        const chunk = ids.slice(from, from + ID_CHUNK)
        await write(target, chunk, newName)
        moved.push({ ...target, ids: chunk })
      }
    }
  } catch (error) {
    for (const done of moved.reverse()) {
      await write(done, done.ids, oldName).catch((e) => console.error('[categories] revert failed', e))
    }
    throw error
  }
}

/** Why the records could not be renamed, in words the user can act on. */
function renameError(error: { code?: string }, newName: string) {
  if (error.code === '23505') {
    return `Sudah ada anggaran "${newName}" di bulan yang sama, jadi nama belum diubah. Hapus salah satu anggarannya dulu.`
  }
  if (error.code === '22001') return 'Nama kategori terlalu panjang, maksimal 50 karakter.'
  return 'Transaksi dan anggaran gagal diperbarui, jadi nama belum diubah. Coba lagi.'
}

/**
 * Change an existing category in place, found by `id` (or by its old name when it
 * has none). Its subcategories, transactions and budgets follow a rename.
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
  // list after a rename, so subcategories and records filed under it stay where they are.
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

  const movesUsages = renamed && !overridesBuiltIn
  let saved: CategoryRecord = { ...current, ...fields }
  let movedChildren: string[] = []

  /** Put the category and its subcategories back as they were. */
  const revertCategory = async () => {
    const { name, emoji, color, parent_category, budget_bucket } = current
    await admin
      .from('user_categories')
      .update({ name, emoji, color, parent_category, budget_bucket })
      .eq('user_id', user.id)
      .eq('id', current.id)
    if (movedChildren.length > 0) {
      await admin
        .from('user_categories')
        .update({ parent_category: oldName })
        .eq('user_id', user.id)
        .in('id', movedChildren)
    }
  }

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

    if (movesUsages) {
      const { data: children, error: childError } = await admin
        .from('user_categories')
        .update({ parent_category: fields.name })
        .eq('user_id', user.id)
        .eq('parent_category', oldName)
        .select('id')
      if (childError) {
        // Put the old name back so the subcategories are not left without a parent.
        await revertCategory()
        throw childError
      }
      movedChildren = children.map((c) => c.id)
    }
  } else if (renamed && backup.some((c) => c.name === fields.name)) {
    return NextResponse.json({ error: DUPLICATE_NAME_ERROR }, { status: 409 })
  }

  if (movesUsages) {
    // Budgets go first: their one-per-month rule is the likeliest thing to refuse.
    const columns: NameColumn[] = [
      { table: 'budgets', column: 'category' },
      { table: 'transactions', column: 'category' },
    ]
    if (current.parent_category) {
      columns.push({ table: 'transactions', column: 'subcategory', under: current.parent_category })
    }
    try {
      await renameInRecords(user.id, columns, oldName, fields.name)
    } catch (error) {
      console.error('[categories] rename failed', error)
      if (hasTable) await revertCategory()
      const failure = error as { code?: string }
      return NextResponse.json(
        { error: renameError(failure, fields.name) },
        { status: failure.code === '23505' ? 409 : 500 }
      )
    }
  }

  await saveBackup(user, [
    ...backup
      .filter((c) => c.name !== oldName && c.name !== saved.name && !(id && c.id === id))
      .map((c) => (movesUsages && c.parent_category === oldName ? { ...c, parent_category: saved.name } : c)),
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

    if (INTERNAL_CATEGORIES.includes(name.trim())) {
      return NextResponse.json({ error: 'Nama itu sudah dipakai kategori bawaan.' }, { status: 409 })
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
