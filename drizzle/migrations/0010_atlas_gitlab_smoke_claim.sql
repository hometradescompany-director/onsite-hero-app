CREATE OR REPLACE FUNCTION public.claim_atlas_gitlab_smoke(p_request uuid, p_actor uuid, p_project bigint)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_request IS NULL OR p_actor IS NULL OR p_project IS NULL OR p_project <= 0 THEN RAISE EXCEPTION 'Invalid smoke claim'; END IF;
  PERFORM pg_advisory_xact_lock(610121, 1);
  IF EXISTS (SELECT 1 FROM public.system_events WHERE dedup_key = 'ci.gitlab.claim:' || p_request::text) THEN RETURN 'duplicate'; END IF;
  IF EXISTS (SELECT 1 FROM public.system_events WHERE name = 'ci.gitlab.claimed' AND occurred_at > now() - interval '2 minutes') THEN RETURN 'cooldown'; END IF;
  INSERT INTO public.system_events(name,pillar,actor_user_id,cell_kind,cell_id,payload,dedup_key)
  VALUES ('ci.gitlab.claimed','operations',p_actor,'gitlab_pipeline',p_request::text,
    jsonb_build_object('projectId',p_project,'ref','main','requestId',p_request,'state','dispatching'), 'ci.gitlab.claim:' || p_request::text);
  RETURN 'claimed';
END;
$$;
REVOKE ALL ON FUNCTION public.claim_atlas_gitlab_smoke(uuid,uuid,bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_atlas_gitlab_smoke(uuid,uuid,bigint) TO service_role;
COMMENT ON FUNCTION public.claim_atlas_gitlab_smoke(uuid,uuid,bigint) IS 'Server-authorized manual GitLab smoke: durable request deduplication and atomic global two-minute cooldown, no background delivery';