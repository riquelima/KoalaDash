-- Individual app accounts managed by the administrator.
-- Replaces the shared team PIN login.

CREATE TABLE IF NOT EXISTS public.kd_users (
  email TEXT PRIMARY KEY,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'team',
  tenant TEXT NOT NULL DEFAULT 'default',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.kd_users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Deny public access on kd_users" ON public.kd_users
  FOR ALL USING (FALSE) WITH CHECK (FALSE);
