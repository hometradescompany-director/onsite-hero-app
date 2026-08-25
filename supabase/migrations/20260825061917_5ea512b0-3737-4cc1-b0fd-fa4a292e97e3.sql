CREATE TABLE public.github_report_shares (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  token_hash text NOT NULL UNIQUE,
  focus_account text NOT NULL,
  payload jsonb NOT NULL,
  created_by uuid REFERENCES auth.users,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '24 hours',
  consumed_at timestamptz,
  consumed_note text
);

GRANT ALL ON public.github_report_shares TO service_role;

ALTER TABLE public.github_report_shares ENABLE ROW LEVEL SECURITY;

CREATE INDEX github_report_shares_expires_idx ON public.github_report_shares (expires_at);