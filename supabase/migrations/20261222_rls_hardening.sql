-- ==============================================================================
-- RayFin — Hardening RLS + SECURITY DEFINER functions
-- Follow-up to the Opus 5.6 audit (2026-12-22). Safe to re-run.
--
-- 1. Revoke EXECUTE on internal balance RPCs / trigger functions from
--    PUBLIC, anon and authenticated. They are only meant to be called by the
--    trg_sync_account_balance trigger (runs as function owner, no grant needed);
--    leaving them callable let any anon/authenticated caller pass an arbitrary
--    p_user_id and mutate another user's balance.
-- 2. Pin search_path on the SECURITY DEFINER functions that remain.
-- 3. Commit the RLS enablement + policies for the core tables so the repo
--    matches what is live in production (previously applied by hand and absent
--    from the migrations folder).
-- ==============================================================================

-- 1. Function privileges -------------------------------------------------------
DO $$
DECLARE
  sig text;
BEGIN
  FOREACH sig IN ARRAY ARRAY[
    'public.mutate_balance_for_user(uuid, character varying, numeric)',
    'public.mutate_balance(character varying, numeric)',
    'public.mutate_balance(character varying, numeric, uuid)',
    'public.fn_sync_account_balance()',
    'public.fn_auto_mutate_balance()',
    'public.handle_new_user()',
    'public.get_daily_expenses_in_month(integer, integer)'
  ] LOOP
    IF to_regprocedure(sig) IS NOT NULL THEN
      EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', sig);
    END IF;
  END LOOP;
END $$;

-- 2. SECURITY DEFINER functions with pinned search_path ------------------------
CREATE OR REPLACE FUNCTION public.mutate_balance_for_user(p_user_id uuid, p_account_name character varying, p_delta numeric)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    UPDATE public.accounts
    SET current_balance = current_balance + p_delta,
        updated_at = pg_catalog.now()
    WHERE account_name = p_account_name
      AND (user_id = p_user_id OR (p_user_id IS NULL AND user_id IS NULL));
END;
$$;

CREATE OR REPLACE FUNCTION public.mutate_balance(p_account_name character varying, p_delta numeric)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    PERFORM public.mutate_balance_for_user(auth.uid(), p_account_name, p_delta);
END;
$$;

CREATE OR REPLACE FUNCTION public.mutate_balance(p_account_name character varying, p_delta numeric, p_user_id uuid DEFAULT auth.uid())
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    UPDATE public.accounts
    SET current_balance = current_balance + p_delta,
        updated_at      = pg_catalog.now()
    WHERE account_name = p_account_name
      AND (user_id = p_user_id OR (p_user_id IS NULL AND user_id = auth.uid()));
END;
$$;

CREATE OR REPLACE FUNCTION public.fn_sync_account_balance()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    -- Rollback previous balance effect on UPDATE or DELETE
    IF (TG_OP = 'DELETE' OR TG_OP = 'UPDATE') THEN
        IF OLD.flow_type = 'EXPENSE' THEN
            PERFORM public.mutate_balance_for_user(OLD.user_id, OLD.source_account, OLD.amount);
        ELSIF OLD.flow_type = 'INCOME' THEN
            PERFORM public.mutate_balance_for_user(OLD.user_id, OLD.source_account, -OLD.amount);
        ELSIF OLD.flow_type = 'TRANSFER_INTERNAL' THEN
            PERFORM public.mutate_balance_for_user(OLD.user_id, OLD.source_account, OLD.amount);
            IF OLD.destination_account IS NOT NULL THEN
                PERFORM public.mutate_balance_for_user(OLD.user_id, OLD.destination_account, -OLD.amount);
            END IF;
        END IF;
    END IF;

    -- Apply new balance effect on INSERT or UPDATE
    IF (TG_OP = 'INSERT' OR TG_OP = 'UPDATE') THEN
        IF NEW.flow_type = 'EXPENSE' THEN
            PERFORM public.mutate_balance_for_user(NEW.user_id, NEW.source_account, -NEW.amount);
        ELSIF NEW.flow_type = 'INCOME' THEN
            PERFORM public.mutate_balance_for_user(NEW.user_id, NEW.source_account, NEW.amount);
        ELSIF NEW.flow_type = 'TRANSFER_INTERNAL' THEN
            PERFORM public.mutate_balance_for_user(NEW.user_id, NEW.source_account, -NEW.amount);
            IF NEW.destination_account IS NOT NULL THEN
                PERFORM public.mutate_balance_for_user(NEW.user_id, NEW.destination_account, NEW.amount);
            END IF;
        END IF;
    END IF;

    IF (TG_OP = 'DELETE') THEN
        RETURN OLD;
    ELSE
        RETURN NEW;
    END IF;
END;
$$;

-- 3. RLS + policies for core tables (parity with live) -------------------------
ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view their own accounts." ON public.accounts;
CREATE POLICY "Users can view their own accounts." ON public.accounts FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can insert their own accounts." ON public.accounts;
CREATE POLICY "Users can insert their own accounts." ON public.accounts FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update their own accounts." ON public.accounts;
CREATE POLICY "Users can update their own accounts." ON public.accounts FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can delete their own accounts." ON public.accounts;
CREATE POLICY "Users can delete their own accounts." ON public.accounts FOR DELETE USING (auth.uid() = user_id);

ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view their own transactions." ON public.transactions;
CREATE POLICY "Users can view their own transactions." ON public.transactions FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can insert their own transactions." ON public.transactions;
CREATE POLICY "Users can insert their own transactions." ON public.transactions FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update their own transactions." ON public.transactions;
CREATE POLICY "Users can update their own transactions." ON public.transactions FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can delete their own transactions." ON public.transactions;
CREATE POLICY "Users can delete their own transactions." ON public.transactions FOR DELETE USING (auth.uid() = user_id);

ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view their own budgets." ON public.budgets;
CREATE POLICY "Users can view their own budgets." ON public.budgets FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can insert their own budgets." ON public.budgets;
CREATE POLICY "Users can insert their own budgets." ON public.budgets FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update their own budgets." ON public.budgets;
CREATE POLICY "Users can update their own budgets." ON public.budgets FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can delete their own budgets." ON public.budgets;
CREATE POLICY "Users can delete their own budgets." ON public.budgets FOR DELETE USING (auth.uid() = user_id);

ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view their own goals." ON public.goals;
CREATE POLICY "Users can view their own goals." ON public.goals FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can insert their own goals." ON public.goals;
CREATE POLICY "Users can insert their own goals." ON public.goals FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update their own goals." ON public.goals;
CREATE POLICY "Users can update their own goals." ON public.goals FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can delete their own goals." ON public.goals;
CREATE POLICY "Users can delete their own goals." ON public.goals FOR DELETE USING (auth.uid() = user_id);

ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view their own assets." ON public.assets;
CREATE POLICY "Users can view their own assets." ON public.assets FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can insert their own assets." ON public.assets;
CREATE POLICY "Users can insert their own assets." ON public.assets FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update their own assets." ON public.assets;
CREATE POLICY "Users can update their own assets." ON public.assets FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can delete their own assets." ON public.assets;
CREATE POLICY "Users can delete their own assets." ON public.assets FOR DELETE USING (auth.uid() = user_id);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public profiles are viewable by authenticated users." ON public.profiles;
CREATE POLICY "Public profiles are viewable by authenticated users." ON public.profiles FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "Users can update own profile." ON public.profiles;
CREATE POLICY "Users can update own profile." ON public.profiles FOR UPDATE USING (auth.uid() = id);
