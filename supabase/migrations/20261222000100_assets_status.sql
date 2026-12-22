-- ==============================================================================
-- RayFin — assets.status (AKTIF / TERJUAL / DILIKUIDASI)
-- The UI (EditAssetModal) already writes this column and the net-worth helper
-- excludes non-AKTIF assets, but the column was missing in production.
-- Safe to re-run.
-- ==============================================================================

ALTER TABLE public.assets
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'AKTIF';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'assets_status_check'
      AND conrelid = 'public.assets'::regclass
  ) THEN
    ALTER TABLE public.assets
      ADD CONSTRAINT assets_status_check CHECK (status IN ('AKTIF', 'TERJUAL', 'DILIKUIDASI'));
  END IF;
END $$;
