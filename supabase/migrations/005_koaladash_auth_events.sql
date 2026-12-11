-- Authentication activity log for the owner's usage dashboard.
-- Records who signed in or out, when, and from which workspace.

CREATE TABLE IF NOT EXISTS public.kd_auth_events (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  tenant TEXT NOT NULL DEFAULT 'default',
  type TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'password',
  user_agent TEXT,
  at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS kd_auth_events_at_idx
  ON public.kd_auth_events (at DESC);

ALTER TABLE public.kd_auth_events ENABLE ROW LEVEL SECURITY;

-- Activity contains account e-mails: server-only access.
CREATE POLICY "Deny public access on kd_auth_events" ON public.kd_auth_events
  FOR ALL USING (FALSE) WITH CHECK (FALSE);
