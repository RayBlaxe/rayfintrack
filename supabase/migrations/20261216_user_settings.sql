-- ==============================================================================
-- RayFin Migration: Cloud Sync Settings (public.user_settings)
-- File: supabase/migrations/20261216_user_settings.sql
-- ==============================================================================
-- Safe to re-run. Self-sufficient: one row per user stores preferences that
-- should follow the account across devices (MacBook browser & installed PWA).
-- The app falls back to localStorage when this table has not been applied yet.

-- 1. Generic updated_at trigger function (also defined in recurring_bills)
CREATE OR REPLACE FUNCTION public.fn_set_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 2. Table public.user_settings
CREATE TABLE IF NOT EXISTS public.user_settings (
  user_id uuid PRIMARY KEY NOT NULL DEFAULT auth.uid()
    REFERENCES auth.users(id) ON DELETE CASCADE,
  custom_baseline bigint CHECK (custom_baseline IS NULL OR custom_baseline > 0),
  daily_food_limit bigint CHECK (daily_food_limit IS NULL OR daily_food_limit >= 0),
  last_used_account text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Re-runnable column guards when an older/partial table already exists
ALTER TABLE public.user_settings
  ADD COLUMN IF NOT EXISTS custom_baseline bigint;
ALTER TABLE public.user_settings
  ADD COLUMN IF NOT EXISTS daily_food_limit bigint;
ALTER TABLE public.user_settings
  ADD COLUMN IF NOT EXISTS last_used_account text;
ALTER TABLE public.user_settings
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- 3. Row Level Security: users may only read/insert/update their own row
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own settings" ON public.user_settings;
CREATE POLICY "Users can view their own settings"
  ON public.user_settings FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own settings" ON public.user_settings;
CREATE POLICY "Users can insert their own settings"
  ON public.user_settings FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own settings" ON public.user_settings;
CREATE POLICY "Users can update their own settings"
  ON public.user_settings FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 4. Keep updated_at fresh on every write
DROP TRIGGER IF EXISTS trg_user_settings_updated_at ON public.user_settings;
CREATE TRIGGER trg_user_settings_updated_at
  BEFORE UPDATE ON public.user_settings
  FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();

-- 5. Explicit PostgREST privileges for signed-in users
GRANT SELECT, INSERT, UPDATE ON public.user_settings TO authenticated;
