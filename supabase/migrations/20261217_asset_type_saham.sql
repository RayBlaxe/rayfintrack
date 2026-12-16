-- ==============================================================================
-- RayFin Migration: Dedicated SAHAM asset type
-- File: supabase/migrations/20261217_asset_type_saham.sql
-- ==============================================================================
-- Separates stock portfolios from generic INVESTASI assets (reksadana, kripto,
-- emas) so the Wallets page can render a dedicated Saham section.

ALTER TABLE public.assets DROP CONSTRAINT IF EXISTS assets_asset_type_check;
ALTER TABLE public.assets
  ADD CONSTRAINT assets_asset_type_check
  CHECK (asset_type IN ('LIKUID', 'TETAP', 'INVESTASI', 'SAHAM'));
