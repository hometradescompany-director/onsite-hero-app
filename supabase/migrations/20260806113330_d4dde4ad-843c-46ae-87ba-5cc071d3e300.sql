CREATE TABLE public.proposition_scores (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  gateway_client_id UUID REFERENCES public.gateway_clients(id) ON DELETE SET NULL,
  proposition_id TEXT NOT NULL,
  claim TEXT NOT NULL,
  verdict TEXT NOT NULL,
  confidence NUMERIC NOT NULL DEFAULT 0,
  maturity_band TEXT NOT NULL,
  evidence_weight INTEGER NOT NULL DEFAULT 0,
  reached_stage TEXT NOT NULL,
  may_enter_doctrine BOOLEAN NOT NULL DEFAULT false,
  score JSONB NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX proposition_scores_user_created_idx ON public.proposition_scores (user_id, created_at DESC);
CREATE INDEX proposition_scores_client_created_idx ON public.proposition_scores (gateway_client_id, created_at DESC);

GRANT SELECT, INSERT ON public.proposition_scores TO authenticated;
GRANT ALL ON public.proposition_scores TO service_role;

ALTER TABLE public.proposition_scores ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own proposition scores"
  ON public.proposition_scores FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can record their own proposition scores"
  ON public.proposition_scores FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());