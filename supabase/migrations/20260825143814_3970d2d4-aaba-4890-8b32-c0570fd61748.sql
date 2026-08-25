CREATE TABLE public.diamond_tier_approvals (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  target_id UUID REFERENCES public.diamond_targets(id) ON DELETE CASCADE,
  run_id UUID REFERENCES public.diamond_runs(id) ON DELETE SET NULL,
  tier TEXT NOT NULL,
  approved_by UUID NOT NULL REFERENCES auth.users(id),
  reason TEXT NOT NULL,
  confirmation_phrase TEXT,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  consumed_at TIMESTAMP WITH TIME ZONE,
  revoked_at TIMESTAMP WITH TIME ZONE,
  revoked_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

GRANT SELECT ON public.diamond_tier_approvals TO authenticated;
GRANT ALL ON public.diamond_tier_approvals TO service_role;

ALTER TABLE public.diamond_tier_approvals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can read Diamond tier approvals"
ON public.diamond_tier_approvals
FOR SELECT
TO authenticated
USING (public.is_staff(auth.uid()));

CREATE TRIGGER update_diamond_tier_approvals_updated_at
BEFORE UPDATE ON public.diamond_tier_approvals
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX diamond_tier_approvals_target_idx ON public.diamond_tier_approvals(target_id);