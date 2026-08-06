CREATE TABLE public.proposition_outcomes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proposition_id text NOT NULL,
  kind text NOT NULL CHECK (kind IN (
    'prediction_succeeded','prediction_failed','failure_mode_discovered',
    'revision','supporting_observation','contradicting_observation'
  )),
  notes text,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  gateway_client_id uuid REFERENCES public.gateway_clients(id) ON DELETE SET NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_proposition_outcomes_prop ON public.proposition_outcomes (proposition_id, occurred_at DESC);
CREATE INDEX idx_proposition_outcomes_user ON public.proposition_outcomes (user_id, created_at DESC);
CREATE INDEX idx_proposition_outcomes_client ON public.proposition_outcomes (gateway_client_id, created_at DESC);

GRANT SELECT, INSERT ON public.proposition_outcomes TO authenticated;
GRANT ALL ON public.proposition_outcomes TO service_role;

ALTER TABLE public.proposition_outcomes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Stewards read their own outcomes"
  ON public.proposition_outcomes FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Stewards submit their own outcomes"
  ON public.proposition_outcomes FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);