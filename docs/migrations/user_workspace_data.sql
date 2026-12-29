-- Migration: Per-account workspace persistence (Academy Checklist, Saved Loadouts, Custom Slang, Trader Journal)
-- Run in Supabase SQL Editor.

CREATE TABLE IF NOT EXISTS public.user_workspace_data (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  completed_guides jsonb NOT NULL DEFAULT '{}'::jsonb,
  presets jsonb NOT NULL DEFAULT '[]'::jsonb,
  slang_cache jsonb NOT NULL DEFAULT '{}'::jsonb,
  trade_journal jsonb NOT NULL DEFAULT '[]'::jsonb,
  journal_public boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_workspace_data ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own workspace data" ON public.user_workspace_data;
CREATE POLICY "Users can view own workspace data"
  ON public.user_workspace_data
  FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Public journals are readable" ON public.user_workspace_data;
CREATE POLICY "Public journals are readable"
  ON public.user_workspace_data
  FOR SELECT
  USING (journal_public = true);

DROP POLICY IF EXISTS "Users can insert own workspace data" ON public.user_workspace_data;
CREATE POLICY "Users can insert own workspace data"
  ON public.user_workspace_data
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own workspace data" ON public.user_workspace_data;
CREATE POLICY "Users can update own workspace data"
  ON public.user_workspace_data
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own workspace data" ON public.user_workspace_data;
CREATE POLICY "Users can delete own workspace data"
  ON public.user_workspace_data
  FOR DELETE
  USING (auth.uid() = user_id);
