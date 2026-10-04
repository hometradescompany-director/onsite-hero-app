DROP POLICY IF EXISTS "Oath versions readable by authenticated" ON public.steward_oath_versions;
DROP POLICY IF EXISTS "Observation kinds readable by authenticated" ON public.steward_observation_kinds;
DROP POLICY IF EXISTS "Thresholds readable by authenticated" ON public.steward_thresholds;
COMMENT ON TABLE public.steward_oath_versions IS 'Reads/writes admin or owner only (interim legacy role rule pending Atlas authority model). Active oath served via server function.';
COMMENT ON TABLE public.steward_observation_kinds IS 'Reads/writes admin or owner only (interim legacy role rule pending Atlas authority model).';
COMMENT ON TABLE public.steward_thresholds IS 'Reads/writes admin or owner only (interim legacy role rule pending Atlas authority model).';