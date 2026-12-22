'use client'

import { useState } from 'react'
import { Check, Loader2, Pencil, Plus, Tag, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { EmptyState } from '@/components/shared/StateFeedback'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useCategories, AppCategory } from '@/hooks/useCategories'
import { cn } from '@/lib/utils'

const LABEL_CLASS = 'mb-1.5 block text-sm font-medium text-foreground'
const FIELD_CLASS =
  'h-11 w-full rounded-lg border border-input bg-card px-3 text-base text-foreground placeholder:text-muted-foreground md:text-sm'

const BUCKET_LABELS: Record<string, string> = {
  needs: 'Kebutuhan pokok',
  wants: 'Keinginan',
  savings: 'Tabungan',
}

const EMOJI_PRESETS = ['🛵', '🏍️', '🚗', '⛽', '🛠️', '🍜', '☕', '🛒', '🛍️', '💊', '🏠', '💻', '🎮', '💡', '💰', '📦', '🐾', '✈️']
const COLOR_PRESETS = ['#10B981', '#06B6D4', '#3B82F6', '#6366F1', '#8B5CF6', '#EC4899', '#F43F5E', '#F97316', '#EAB308', '#64748B']

export default function CategoriesPage() {
  const { categories, customCategories, addOrUpdateCategory, deleteCategory, loading } = useCategories()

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
        name: name.trim(),
        emoji,
        color,
        parent_category: isSubcategory && parentCategory ? parentCategory : null,
        budget_bucket: budgetBucket,
      })
      setModalOpen(false)
    } catch (err: any) {
      setError(err.message || 'Gagal menyimpan kategori')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (cat: AppCategory) => {
    if (!confirm(`Hapus kategori kustom "${cat.name}"?`)) return
    try {
      await deleteCategory(cat.name, cat.id)
    } catch (err: any) {
      alert(err.message || 'Gagal menghapus')
    }
  }

  // Parent category options (main categories that don't have parents)
  const parentOptions = categories.filter(c => !c.parent_category)
  const defaultCategories = categories.filter(c => !c.is_custom)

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

      {/* Custom Categories Section */}
      <section aria-labelledby="custom-title" className="overflow-hidden rounded-xl border border-border bg-card">
        <h2 id="custom-title" className="px-4 py-4 text-base font-semibold text-foreground md:px-5">
          Kategori kustom{' '}
          <span className="text-sm font-normal tabular-nums text-muted-foreground">{customCategories.length}</span>
        </h2>

        <div className="divide-y divide-border border-t border-border">
          {customCategories.length === 0 ? (
            <EmptyState
              icon={Tag}
              title="Belum ada kategori kustom"
              description={'Tambahkan kategori atau subkategori baru, misalnya "Bensin Motor" di bawah Transportasi.'}
            />
          ) : (
            customCategories.map((cat) => (
              <div key={cat.name} className="flex items-center justify-between gap-3 px-4 py-2 md:px-5">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="shrink-0 text-xl" aria-hidden="true">{cat.emoji}</span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-foreground">{cat.name}</span>
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {cat.parent_category ? `Sub dari ${cat.parent_category}` : 'Kategori utama'} ·{' '}
                      {BUCKET_LABELS[cat.budget_bucket] ?? cat.budget_bucket}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center">
                  <button
                    type="button"
                    onClick={() => openEditModal(cat)}
                    className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground md:h-9 md:w-9"
                    title="Edit kategori"
                    aria-label={`Edit kategori ${cat.name}`}
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(cat)}
                    className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-expense/10 hover:text-expense md:h-9 md:w-9"
                    title="Hapus kategori"
                    aria-label={`Hapus kategori ${cat.name}`}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Default Categories Section */}
      <section aria-labelledby="default-title" className="overflow-hidden rounded-xl border border-border bg-card">
        <h2 id="default-title" className="px-4 py-4 text-base font-semibold text-foreground md:px-5">
          Kategori bawaan{' '}
          <span className="text-sm font-normal tabular-nums text-muted-foreground">{defaultCategories.length}</span>
        </h2>

        <div className="divide-y divide-border border-t border-border">
          {defaultCategories.map((cat) => (
            <div key={cat.name} className="flex items-center justify-between gap-3 px-4 py-2 md:px-5">
              <div className="flex min-w-0 items-center gap-3">
                <span className="shrink-0 text-xl" aria-hidden="true">{cat.emoji}</span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium text-foreground">{cat.name}</span>
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: cat.color }}
                    />
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {BUCKET_LABELS[cat.budget_bucket] ?? cat.budget_bucket}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openAddModal(cat.name)}
                aria-label={`Tambah subkategori ${cat.name}`}
                className="flex h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-sm font-medium text-primary hover:underline md:h-9"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Subkategori
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Add / Edit Modal */}
      <Dialog open={modalOpen} onOpenChange={(next) => !saving && setModalOpen(next)}>
        <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto" aria-describedby={undefined}>
          <DialogHeader className="pr-10">
            <DialogTitle>
              {editingCat ? 'Edit kategori' : isSubcategory ? 'Tambah subkategori' : 'Tambah kategori'}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4">
            {/* Name */}
            <div>
              <label htmlFor="cat-name" className={LABEL_CLASS}>
                Nama {isSubcategory ? 'subkategori' : 'kategori'}
              </label>
              <input
                id="cat-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={isSubcategory ? 'Contoh: Bensin Motor' : 'Contoh: Hobi & Kreasi'}
                className={FIELD_CLASS}
                required
                autoFocus
              />
            </div>

            {/* Subcategory Checkbox */}
            <label className="flex min-h-11 items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={isSubcategory}
                onChange={(e) => setIsSubcategory(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              Jadikan subkategori
            </label>

            {isSubcategory && (
              <div>
                <label htmlFor="cat-parent" className={LABEL_CLASS}>
                  Kategori induk
                </label>
                <select
                  id="cat-parent"
                  value={parentCategory}
                  onChange={(e) => setParentCategory(e.target.value)}
                  className={FIELD_CLASS}
                  required={isSubcategory}
                >
                  <option value="">Pilih kategori induk</option>
                  {parentOptions.map(p => (
                    <option key={p.name} value={p.name}>{p.emoji} {p.name}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Emoji Selection */}
            <div>
              <label htmlFor="cat-emoji" className={LABEL_CLASS}>
                Emoji
              </label>
              <input
                id="cat-emoji"
                type="text"
                value={emoji}
                onChange={(e) => setEmoji(e.target.value)}
                className={cn(FIELD_CLASS, 'mb-2 w-20 text-center')}
              />
              <div className="flex flex-wrap gap-1.5">
                {EMOJI_PRESETS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setEmoji(em)}
                    aria-label={`Pakai emoji ${em}`}
                    aria-pressed={emoji === em}
                    className={cn(
                      'flex h-9 w-9 items-center justify-center rounded-lg border text-base transition-colors',
                      emoji === em ? 'border-primary bg-primary/10' : 'border-transparent bg-surface-2'
                    )}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>

            {/* Color Selection */}
            <div>
              <p className={LABEL_CLASS}>Warna penanda</p>
              <div className="flex flex-wrap gap-2">
                {COLOR_PRESETS.map((col, idx) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setColor(col)}
                    aria-label={`Warna ${idx + 1}`}
                    aria-pressed={color === col}
                    className={cn(
                      'flex h-8 w-8 items-center justify-center rounded-full',
                      color === col && 'ring-2 ring-primary ring-offset-2 ring-offset-card'
                    )}
                    style={{ backgroundColor: col }}
                  >
                    {color === col && <Check className="h-4 w-4 text-white" aria-hidden="true" />}
                  </button>
                ))}
              </div>
            </div>

            {/* Budget Bucket (50/30/20) */}
            <div>
              <label htmlFor="cat-bucket" className={LABEL_CLASS}>
                Klasifikasi 50/30/20
              </label>
              <select
                id="cat-bucket"
                value={budgetBucket}
                onChange={(e) => setBudgetBucket(e.target.value as 'needs' | 'wants' | 'savings')}
                className={FIELD_CLASS}
              >
                <option value="needs">Kebutuhan pokok (maks 50%)</option>
                <option value="wants">Keinginan & gaya hidup (maks 30%)</option>
                <option value="savings">Tabungan & investasi (20%)</option>
              </select>
            </div>

            {error && <p role="alert" className="text-sm text-expense">{error}</p>}

            <Button type="submit" disabled={saving} className="h-11 w-full shadow-none">
              {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {saving ? 'Menyimpan...' : 'Simpan kategori'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
