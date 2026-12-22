'use client'

import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { fetchUserSettings, upsertUserSettings } from '@/lib/queries'
import {
  EMPTY_USER_SETTINGS,
  readLocalUserSettings,
  type UserSettingsPatch,
  type UserSettingsValues,
} from '@/lib/userSettings'

interface UserSettingsSnapshot {
  data: UserSettingsValues
  loading: boolean
  cloudAvailable: boolean
}

const DEFAULT_SNAPSHOT: UserSettingsSnapshot = {
  data: EMPTY_USER_SETTINGS,
  loading: true,
  cloudAvailable: true,
}

// One shared cache/fetch per signed-in user so every component that reads a
// preference (dashboard, daily budget card, transaction modal) stays in sync
// without duplicate Supabase requests.
const snapshotCache = new Map<string, UserSettingsSnapshot>()
const listeners = new Map<string, Set<() => void>>()
const inflight = new Map<string, Promise<void>>()
const loadedUsers = new Set<string>()

function getSnapshot(userId: string): UserSettingsSnapshot {
  return snapshotCache.get(userId) ?? DEFAULT_SNAPSHOT
}

function emit(userId: string) {
  const subs = listeners.get(userId)
  if (!subs) return
  subs.forEach((cb) => cb())
}

function setSnapshot(userId: string, patch: Partial<UserSettingsSnapshot>) {
  const current = getSnapshot(userId)
  snapshotCache.set(userId, { ...current, ...patch })
  emit(userId)
}

function subscribe(userId: string, callback: () => void): () => void {
  let subs = listeners.get(userId)
  if (!subs) {
    subs = new Set()
    listeners.set(userId, subs)
  }
  subs.add(callback)
  return () => {
    subs?.delete(callback)
  }
}

async function loadUserSettings(userId: string): Promise<void> {
  if (loadedUsers.has(userId)) return
  const existing = inflight.get(userId)
  if (existing) return existing

  const task = (async () => {
    // Seed with local fallback first so the UI renders immediately.
    const local = readLocalUserSettings(userId)
    setSnapshot(userId, {
      data: { ...getSnapshot(userId).data, ...local },
      loading: true,
    })

    const result = await fetchUserSettings(userId)
    if (!result.available) {
      // Table not migrated yet or offline — keep local values silently.
      setSnapshot(userId, {
        data: { ...getSnapshot(userId).data, ...local },
        loading: false,
        cloudAvailable: false,
      })
      loadedUsers.add(userId)
      return
    }

    const row = result.data
    const effective: UserSettingsValues = {
      custom_baseline:
        row?.custom_baseline != null ? Number(row.custom_baseline) : local.custom_baseline,
      daily_food_limit:
        row?.daily_food_limit != null ? Number(row.daily_food_limit) : local.daily_food_limit,
      last_used_account: row?.last_used_account ?? local.last_used_account,
    }
    setSnapshot(userId, {
      data: effective,
      loading: false,
      cloudAvailable: true,
    })
    loadedUsers.add(userId)

    // First-run migration: upload settings that only exist on this device.
    // `local` comes from keys scoped to this user id, so it can't be another
    // user's data; never feed unscoped localStorage values into this patch.
    const migrationPatch: UserSettingsPatch = {}
    if (row?.custom_baseline == null && local.custom_baseline != null) {
      migrationPatch.custom_baseline = local.custom_baseline
    }
    if (row?.daily_food_limit == null && local.daily_food_limit != null) {
      migrationPatch.daily_food_limit = local.daily_food_limit
    }
    if (!row?.last_used_account && local.last_used_account) {
      migrationPatch.last_used_account = local.last_used_account
    }
    if (Object.keys(migrationPatch).length > 0) {
      void upsertUserSettings(userId, migrationPatch)
    }
  })().finally(() => {
    inflight.delete(userId)
  })

  inflight.set(userId, task)
  return task
}

export function useUserSettings() {
  const { user } = useAuth()
  const userId = user?.id ?? null

  const [snapshot, setLocalSnapshot] = useState<UserSettingsSnapshot>(DEFAULT_SNAPSHOT)

  useEffect(() => {
    if (!userId) {
      setLocalSnapshot(DEFAULT_SNAPSHOT)
      return
    }

    const sync = () => setLocalSnapshot({ ...getSnapshot(userId) })
    sync()
    const unsubscribe = subscribe(userId, sync)
    void loadUserSettings(userId)
    return unsubscribe
  }, [userId])

  const updateSettings = useCallback(
    async (patch: UserSettingsPatch): Promise<boolean> => {
      if (!userId) return false
      const current = getSnapshot(userId)
      const optimisticData: UserSettingsValues = {
        ...current.data,
        ...patch,
      }
      setSnapshot(userId, { data: optimisticData })

      const ok = await upsertUserSettings(userId, patch)
      if (!ok) {
        setSnapshot(userId, { cloudAvailable: false })
      }
      return ok
    },
    [userId]
  )

  const refresh = useCallback(async () => {
    if (!userId) return
    loadedUsers.delete(userId)
    snapshotCache.delete(userId)
    await loadUserSettings(userId)
  }, [userId])

  return {
    settings: snapshot.data,
    isLoading: snapshot.loading,
    cloudAvailable: snapshot.cloudAvailable,
    updateSettings,
    refresh,
  }
}
