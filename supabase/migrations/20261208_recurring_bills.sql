-- ==============================================================================
-- RayFin Migration: Recurring Bills & Bill Payment History (Langganan & Tagihan)
-- File: supabase/migrations/20261208_recurring_bills.sql
-- ==============================================================================

-- 1. Generic updated_at trigger function
CREATE OR REPLACE FUNCTION public.fn_set_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 2. Table public.recurring_bills
CREATE TABLE IF NOT EXISTS public.recurring_bills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  provider text NOT NULL,
  bill_type text NOT NULL CHECK (
    bill_type IN ('UTILITY', 'TELECOM', 'SUBSCRIPTION', 'CREDIT_CARD', 'PAY_LATER', 'INSURANCE', 'LOAN', 'OTHER')
  ),
  amount numeric(15,2) NOT NULL CHECK (amount >= 0),
  cycle text NOT NULL DEFAULT 'MONTHLY' CHECK (
    cycle IN ('WEEKLY', 'MONTHLY', 'QUARTERLY', 'SEMIANNUAL', 'YEARLY', 'ONE_TIME')
  ),
  due_date date NOT NULL,
  reminder_days_before integer NOT NULL DEFAULT 3,
  autopay boolean NOT NULL DEFAULT false,
  source_account text,
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (
    status IN ('ACTIVE', 'PAUSED', 'DONE')
  ),
  notes text,
  last_paid_at timestamptz,
  last_paid_amount numeric(15,2),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_recurring_bills_user_status_due
  ON public.recurring_bills(user_id, status, due_date);

ALTER TABLE public.recurring_bills ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage their own recurring bills" ON public.recurring_bills;
CREATE POLICY "Users can manage their own recurring bills"
  ON public.recurring_bills FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP TRIGGER IF EXISTS trg_recurring_bills_updated_at ON public.recurring_bills;
CREATE TRIGGER trg_recurring_bills_updated_at
  BEFORE UPDATE ON public.recurring_bills
  FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();

-- 3. Table public.bill_payments (payment history)
CREATE TABLE IF NOT EXISTS public.bill_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  bill_id uuid NOT NULL REFERENCES public.recurring_bills(id) ON DELETE CASCADE,
  period date NOT NULL,
  amount numeric(15,2) NOT NULL CHECK (amount >= 0),
  paid_at timestamptz NOT NULL DEFAULT now(),
  transaction_id uuid NULL,
  notes text,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_bill_payments_user_paid_at
  ON public.bill_payments(user_id, paid_at DESC);

CREATE INDEX IF NOT EXISTS idx_bill_payments_bill_id
  ON public.bill_payments(bill_id);

ALTER TABLE public.bill_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage their own bill payments" ON public.bill_payments;
CREATE POLICY "Users can manage their own bill payments"
  ON public.bill_payments FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
