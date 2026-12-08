-- ==============================================================================
-- RayFin 2.0 Migration: Multi-Transaction Drafts on public.chat_messages
-- File: supabase/migrations/20261209_advisor_multi_drafts.sql
-- ==============================================================================
-- Adds index-aligned multi-draft storage columns to existing public.chat_messages.
-- Existing per-user RLS policy ("Users can manage their own chat messages")
-- already covers all columns on this table; no new table or RLS change needed.

ALTER TABLE public.chat_messages
  ADD COLUMN IF NOT EXISTS drafts jsonb;

ALTER TABLE public.chat_messages
  ADD COLUMN IF NOT EXISTS drafts_saved jsonb;
