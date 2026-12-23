'use client'

import { useState, type ReactNode } from 'react'
import { Check, Loader2, Pencil, Plus, Tag, Trash2 } from 'lucide-react'
import { FIELD_CLASS, FIXED_FOOTER_DIALOG, FormDialog, FormError, FormField, LABEL_CLASS } from '@/components/shared/FormDialog'
import { PageHeader } from '@/components/shared/PageHeader'
import { EmptyState, ErrorBanner, ListSkeleton } from '@/components/shared/StateFeedback'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { useConfirmDelete } from '@/components/wallets/useConfirmDelete'
import { useCategories, AppCategory } from '@/hooks/useCategories'
import { CATEGORY_EMOJI } from '@/lib/constants'
import { friendlyTransactionError } from '@/lib/errorMessages'
import { cn } from '@/lib/utils'

const BUCKET_LABELS: Record<string, string> = {
  needs: 'Kebutuhan pokok',
  wants: 'Keinginan',
  savings: 'Tabungan',
}

const EMOJI_PRESETS = ['🛵', '🏍️', '🚗', '⛽', '🛠️', '🍜', '☕', '🛒', '🛍️', '💊', '🏠', '💻', '🎮', '💡', '💰', '📦', '🐾', '✈️']
/** Stored with the category as user data, so these stay literal colors. */
const COLOR_PRESETS = ['#10B981', '#06B6D4', '#3B82F6', '#6366F1', '#8B5CF6', '#EC4899', '#F43F5E', '#F97316', '#EAB308', '#64748B']

function CategoryRow({ category, children }: { category: AppCategory; children: ReactNode }) {
  const bucket = BUCKET_LABELS[category.budget_bucket] ?? category.budget_bucket
  return (
    <li className="flex items-center justify-between gap-3 px-4 py-2 md:px-5">
      <div className="flex min-w-0 items-center gap-3">
        <span className="w-7 shrink-0 text-center text-xl" aria-hidden="true">
          {category.emoji}
        </span>
        <div className="min-w-0">
          <p className="flex items-center gap-2">
            <span className="truncate text-sm font-medium text-foreground">{category.name}</span>
            <span
              aria-hidden="true"
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: category.color }}
            />
          </p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {category.parent_category ? `Sub dari ${category.parent_category}, ` : ''}
            {bucket}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1">{children}</div>
    </li>
  )
}

export default function CategoriesPage() {
  const {
    categories,
    customCategories,
    addOrUpdateCategory,
    deleteCategory,
    loading,
    error: loadError,
    refetchCategories,
  } = useCategories()
  const { requestDelete, confirmDialog } = useConfirmDelete()

  const [modalOpen, setModalOpen] = useState(false)
  const [editingCat, setEditingCat] = useState<AppCategory | null>(null)
  const [name, setName] = useState('')
  const [emoji, setEmoji] = useState('📦')
  const [color, setColor] = useState('#10B981')
  const [parentCategory, setParentCategory] = useState<string>('')
  const [budgetBucket, setBudgetBucket] = useState<'needs' | 'wants' | 'savings'>('needs')
  const [isSubcategory, setIsSubcategory] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const openAddModal = (parent?: string) => {
    setEditingCat(null)
    setName('')
    setEmoji('📦')
    setColor('#10B981')
    if (parent) {
      setIsSubcategory(true)
      setParentCategory(parent)
    } else {
      setIsSubcategory(false)
      setParentCategory('')
    }
    setBudgetBucket('needs')
    setError('')
    setModalOpen(true)
  }

  const openEditModal = (cat: AppCategory) => {
    setEditingCat(cat)
    setName(cat.name)
    setEmoji(cat.emoji)
    setColor(cat.color)
    setIsSubcategory(!!cat.parent_category)
    setParentCategory(cat.parent_category || '')
    setBudgetBucket(cat.budget_bucket)
    setError('')
    setModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      setError('Nama kategori tidak boleh kosong')
      return
    }

    setSaving(true)
    setError('')
    try {
      await addOrUpdateCategory({
        id: editingCat?.id,
        original_name: editingCat?.name,
        name: name.trim(),
        emoji,
        color,
        parent_category: isSubcategory && parentCategory ? parentCategory : null,
        budget_bucket: budgetBucket,
      })
      setModalOpen(false)
    } catch (err) {
      setError(friendlyTransactionError(err, 'Gagal menyimpan kategori'))
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = (cat: AppCategory) =>
    requestDelete({
      title: `Hapus kategori ${cat.name}?`,
      description:
        'Transaksi yang sudah memakai kategori ini tetap tersimpan dengan nama yang sama. Tindakan ini tidak bisa dibatalkan.',
      successMessage: 'Kategori dihapus',
      run: () => deleteCategory(cat.name, cat.id),
    })

  // Parent category options (main categories that don't have parents)
  const parentOptions = categories.filter((c) => !c.parent_category && c.name !== editingCat?.name)
  const defaultCategories = categories.filter((c) => !c.is_custom)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Kategori"
        description="Tambah atau sesuaikan kategori dan subkategori"
        backHref="/profile"
        backLabel="Kembali ke Profil"
        actions={
          <Button type="button" onClick={() => openAddModal()} className="h-11 rounded-lg shadow-none md:h-10">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Tambah
          </Button>
        }
      />

      {loadError && (
        <ErrorBanner title="Gagal memuat kategori kustom" message={loadError} onRetry={refetchCategories} />
      )}

      {loading ? (
        <ListSkeleton rows={8} label="Memuat kategori" />
      ) : (
        <>
          {/* Without the list, "none yet" would be a guess */}
          {(customCategories.length > 0 || !loadError) && (
            <section aria-labelledby="custom-title" className="overflow-hidden rounded-xl border border-border bg-card">
              <h2
                id="custom-title"
                className="border-b border-border px-4 py-4 text-base font-semibold text-foreground md:px-5"
              >
                Kategori kustom{' '}
                <span className="text-sm font-normal tabular-nums text-muted-foreground">
                  {customCategories.length}
                </span>
              </h2>

              {customCategories.length === 0 ? (
                <EmptyState
                  icon={Tag}
                  title="Belum ada kategori kustom"
                  description={'Tambahkan kategori atau subkategori baru, misalnya "Bensin Motor" di bawah Transportasi.'}
                />
              ) : (
                <ul className="divide-y divide-border">
                  {customCategories.map((cat) => (
                    <CategoryRow key={cat.name} category={cat}>
                      <button
                        type="button"
                        onClick={() => openEditModal(cat)}
                        className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground md:h-9 md:w-9"
                        title="Edit"
                        aria-label={`Edit kategori ${cat.name}`}
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => confirmDelete(cat)}
                        className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-expense/10 hover:text-expense md:h-9 md:w-9"
                        title="Hapus"
                        aria-label={`Hapus kategori ${cat.name}`}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </CategoryRow>
                  ))}
                </ul>
              )}
            </section>
          )}

          <section aria-labelledby="default-title" className="overflow-hidden rounded-xl border border-border bg-card">
            <h2
              id="default-title"
              className="border-b border-border px-4 py-4 text-base font-semibold text-foreground md:px-5"
            >
              Kategori bawaan{' '}
              <span className="text-sm font-normal tabular-nums text-muted-foreground">{defaultCategories.length}</span>
            </h2>

            <ul className="divide-y divide-border">
              {defaultCategories.map((cat) => (
                <CategoryRow key={cat.name} category={cat}>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => openAddModal(cat.name)}
                    aria-label={`Tambah subkategori ${cat.name}`}
                    className="h-11 rounded-lg px-2 text-muted-foreground hover:text-foreground md:h-9"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Subkategori
                  </Button>
                </CategoryRow>
              ))}
            </ul>
          </section>
        </>
      )}

      <FormDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        busy={saving}
        title={editingCat ? 'Edit kategori' : isSubcategory ? 'Tambah subkategori' : 'Tambah kategori'}
        description="Dipakai di transaksi, anggaran, dan pembagian 50/30/20"
        className={FIXED_FOOTER_DIALOG}
      >
        <form onSubmit={handleSave} className="-mx-6 flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 pb-5 pt-1">
            <FormField
              label={isSubcategory ? 'Nama subkategori' : 'Nama kategori'}
              hint={
                editingCat && name.trim() !== editingCat.name
                  ? editingCat.name in CATEGORY_EMOJI
                    ? `"${editingCat.name}" tetap ada sebagai kategori bawaan, jadi transaksi dan anggaran lama tetap memakainya.`
                    : `Transaksi dan anggaran yang memakai "${editingCat.name}" ikut berganti nama.`
                  : undefined
              }
            >
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value)
                  if (error) setError('')
                }}
                placeholder={isSubcategory ? 'Contoh: Bensin Motor' : 'Contoh: Hobi & Kreasi'}
                className={FIELD_CLASS}
                required
              />
            </FormField>

            <label className="flex min-h-11 items-center justify-between gap-3">
              <span className="text-sm font-medium text-foreground">Jadikan subkategori</span>
              <Switch checked={isSubcategory} onCheckedChange={setIsSubcategory} />
            </label>

            {isSubcategory && (
              <FormField label="Kategori induk">
                <select
                  value={parentCategory}
                  onChange={(e) => setParentCategory(e.target.value)}
                  className={FIELD_CLASS}
                  required
                >
                  <option value="">Pilih kategori induk</option>
                  {parentOptions.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.emoji} {p.name}
                    </option>
                  ))}
                </select>
              </FormField>
            )}

            <FormField label="Klasifikasi 50/30/20">
              <select
                value={budgetBucket}
                onChange={(e) => setBudgetBucket(e.target.value as 'needs' | 'wants' | 'savings')}
                className={FIELD_CLASS}
              >
                <option value="needs">Kebutuhan pokok (maks 50%)</option>
                <option value="wants">Keinginan & gaya hidup (maks 30%)</option>
                <option value="savings">Tabungan & investasi (20%)</option>
              </select>
            </FormField>

            <div>
              <FormField label="Emoji">
                <input
                  type="text"
                  value={emoji}
                  onChange={(e) => setEmoji(e.target.value)}
                  className={cn(FIELD_CLASS, 'w-20 text-center')}
                />
              </FormField>
              <div role="group" aria-label="Pilihan emoji" className="mt-2 flex flex-wrap gap-1.5">
                {EMOJI_PRESETS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setEmoji(em)}
                    aria-label={`Pakai emoji ${em}`}
                    aria-pressed={emoji === em}
                    className={cn(
                      'flex h-11 w-11 items-center justify-center rounded-lg border text-lg transition-colors md:h-9 md:w-9 md:text-base',
                      emoji === em ? 'border-primary bg-primary/10' : 'border-transparent bg-surface-2'
                    )}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>

            <fieldset>
              <legend className={LABEL_CLASS}>Warna penanda</legend>
              {/* The button is the touch target, the dot inside it is the swatch. */}
              <div className="-mx-1.5 flex flex-wrap">
                {COLOR_PRESETS.map((col, idx) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setColor(col)}
                    aria-label={`Warna ${idx + 1}`}
                    aria-pressed={color === col}
                    className="flex h-11 w-11 items-center justify-center rounded-lg"
                  >
                    <span
                      className={cn(
                        'flex h-8 w-8 items-center justify-center rounded-full',
                        color === col && 'ring-2 ring-primary ring-offset-2 ring-offset-card'
                      )}
                      style={{ backgroundColor: col }}
                    >
                      {color === col && <Check className="h-4 w-4 text-white" aria-hidden="true" />}
                    </span>
                  </button>
                ))}
              </div>
            </fieldset>
          </div>

          <div className="shrink-0 space-y-3 border-t border-border px-6 pt-4">
            <FormError message={error} />
            <Button type="submit" disabled={saving} className="h-11 w-full rounded-lg shadow-none">
              {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {saving ? 'Menyimpan...' : 'Simpan kategori'}
            </Button>
          </div>
        </form>
      </FormDialog>

      {confirmDialog}
    </div>
  )
}
