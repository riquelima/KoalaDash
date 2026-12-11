-- Trial registry: one row per Google workspace (tenant).
-- The legacy password admin uses the 'default' tenant and is never locked.

CREATE TABLE IF NOT EXISTS public.kd_accounts (
  tenant TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  name TEXT,
  picture TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  trial_ends_at TIMESTAMPTZ NOT NULL,
  blocked BOOLEAN NOT NULL DEFAULT FALSE,
  last_login_at TIMESTAMPTZ
);

ALTER TABLE public.kd_accounts ENABLE ROW LEVEL SECURITY;

-- Accounts contain billing/trial data: deny public access, server only.
CREATE POLICY "Deny public access on kd_accounts" ON public.kd_accounts
  FOR ALL USING (FALSE) WITH CHECK (FALSE);
