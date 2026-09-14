
REVOKE ALL ON FUNCTION public.guard_entity_relationship_org() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guard_record_org_coherence() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.assert_same_organisation(uuid[]) FROM PUBLIC, anon, authenticated;
