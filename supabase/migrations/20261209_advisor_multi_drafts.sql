-- ==============================================================================
-- RayFin 2.0 Migration: Multi-Transaction Drafts on public.chat_messages
-- File: supabase/migrations/20261209_advisor_multi_drafts.sql
-- ==============================================================================
-- Safe to re-run. Self-sufficient: creates public.chat_messages when the base
-- migration (20261119_comprehensive_features.sql) was never applied, then adds
-- the index-aligned multi-draft columns used by the AI Advisor.

-- 1. Base table (no-op if it already exists)
CREATE TABLE IF NOT EXISTS public.chat_messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  type TEXT DEFAULT 'TEXT',
  content TEXT NOT NULL,
  draft JSONB,
  saved BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_user_created
  ON public.chat_messages(user_id, created_at ASC);

-- 2. Multi-draft columns
ALTER TABLE public.chat_messages
  ADD COLUMN IF NOT EXISTS drafts jsonb;

ALTER TABLE public.chat_messages
  ADD COLUMN IF NOT EXISTS drafts_saved jsonb;

-- 3. Row level security (per-user, covers every column on the table)
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage their own chat messages" ON public.chat_messages;
CREATE POLICY "Users can manage their own chat messages"
  ON public.chat_messages FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);