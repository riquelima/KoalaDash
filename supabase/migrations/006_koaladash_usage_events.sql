-- In-app usage events (tabs opened, links clicked) for the owner dashboard.

CREATE TABLE IF NOT EXISTS public.kd_usage_events (
  id TEXT PRIMARY KEY,
  tenant TEXT NOT NULL DEFAULT 'default',
  email TEXT,
  type TEXT NOT NULL,
  target TEXT NOT NULL,
  at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS kd_usage_events_at_idx
  ON public.kd_usage_events (at DESC);

ALTER TABLE public.kd_usage_events ENABLE ROW LEVEL SECURITY;

-- Usage rows carry account e-mails: server-only access.
CREATE POLICY "Deny public access on kd_usage_events" ON public.kd_usage_events
  FOR ALL USING (FALSE) WITH CHECK (FALSE);
