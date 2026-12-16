'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { useAuth } from '@/context/AuthContext'
import { useUserSettings } from '@/hooks/useUserSettings'

export interface DailyBudgetSettings {
  foodDailyLimit: number
  generalDailyLimit: number
  useAutoGeneral: boolean
}

const STORAGE_KEY_PREFIX = 'rayfin_daily_budget_settings_'

const DEFAULT_SETTINGS: DailyBudgetSettings = {
  foodDailyLimit: 50000, // Rp 50.000 default for food
  generalDailyLimit: 150000, // Rp 150.000 default total per day
  useAutoGeneral: true, // Default to auto safe-to-spend
}

export function useDailyBudgetSettings() {
  const { user } = useAuth()
  const { settings: cloudSettings, updateSettings: updateCloudSettings } = useUserSettings()
  const [localSettings, setLocalSettings] = useState<DailyBudgetSettings>(DEFAULT_SETTINGS)
  const [isLoaded, setIsLoaded] = useState(false)

  const storageKey = user ? `${STORAGE_KEY_PREFIX}${user.id}` : null

  const loadSettings = useCallback(() => {
    if (!storageKey) {
      setLocalSettings(DEFAULT_SETTINGS)
      setIsLoaded(true)
      return
    }
    try {
      const stored = localStorage.getItem(storageKey)
      if (stored) {
        const parsed = JSON.parse(stored)
        setLocalSettings({
          ...DEFAULT_SETTINGS,
          ...parsed,
          foodDailyLimit: Number(parsed?.foodDailyLimit) > 0 ? Number(parsed.foodDailyLimit) : DEFAULT_SETTINGS.foodDailyLimit,
          generalDailyLimit: Number(parsed?.generalDailyLimit) > 0 ? Number(parsed.generalDailyLimit) : DEFAULT_SETTINGS.generalDailyLimit,
        })
      } else {
        setLocalSettings(DEFAULT_SETTINGS)
      }
    } catch (e) {
      console.error('Error loading daily budget settings', e)
    } finally {
      setIsLoaded(true)
    }
  }, [storageKey])

  useEffect(() => {
    loadSettings()
    const handleStorage = (e: StorageEvent) => {
      if (e.key === storageKey) {
        loadSettings()
      }
    }
    window.addEventListener('storage', handleStorage)
    window.addEventListener('rayfin_daily_budget_updated', loadSettings)
    return () => {
      window.removeEventListener('storage', handleStorage)
      window.removeEventListener('rayfin_daily_budget_updated', loadSettings)
    }
  }, [loadSettings, storageKey])

  // Cloud `daily_food_limit` wins when present; local settings are the fallback
  // for both the food limit and the local-only general/auto preferences.
  const settings = useMemo<DailyBudgetSettings>(() => {
    const cloudFood = cloudSettings.daily_food_limit
    return {
      ...localSettings,
      foodDailyLimit:
        cloudFood !== null && cloudFood !== undefined && Number.isFinite(Number(cloudFood)) && Number(cloudFood) >= 0
          ? Number(cloudFood)
          : localSettings.foodDailyLimit,
    }
  }, [localSettings, cloudSettings.daily_food_limit])

  const updateSettings = useCallback(
    (newSettings: Partial<DailyBudgetSettings>) => {
      if (!storageKey) return
      const updated = { ...settings, ...newSettings }
      setLocalSettings(updated)
      try {
        localStorage.setItem(storageKey, JSON.stringify(updated))
        window.dispatchEvent(new Event('rayfin_daily_budget_updated'))
      } catch (e) {
        console.error('Error saving daily budget settings', e)
      }
      if (newSettings.foodDailyLimit !== undefined) {
        // Fire-and-forget: hook updates its cache optimistically and falls back
        // to localStorage if Supabase user_settings is unavailable.
        void updateCloudSettings({ daily_food_limit: updated.foodDailyLimit })
      }
    },
    [storageKey, settings, updateCloudSettings]
  )

  return {
    settings,
    isLoaded,
    updateSettings,
  }
}
