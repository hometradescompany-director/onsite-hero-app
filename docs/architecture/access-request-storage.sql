CREATE TABLE public.atlas_access_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  email text NOT NULL CHECK (char_length(email) BETWEEN 3 AND 254),
  team text NOT NULL CHECK (char_length(team) BETWEEN 1 AND 160),
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 2000),
  spam_suspected boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.atlas_access_requests TO authenticated;
GRANT ALL ON public.atlas_access_requests TO service_role;
ALTER TABLE public.atlas_access_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Atlas operators read access requests" ON public.atlas_access_requests
  FOR SELECT TO authenticated USING (
    public.has_role((select auth.uid()), 'owner') OR public.has_role((select auth.uid()), 'admin')
  );
CREATE INDEX atlas_access_requests_created_idx ON public.atlas_access_requests (created_at DESC, id DESC);
CREATE FUNCTION public.record_atlas_access_request() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.system_events (name, pillar, cell_kind, cell_id, payload, dedup_key)
  VALUES ('atlas.access_requested', 'communications', 'atlas_access_request', NEW.id::text,
    '{}'::jsonb, 'atlas.access_requested:' || NEW.id::text);
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.record_atlas_access_request() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER atlas_access_request_event AFTER INSERT ON public.atlas_access_requests
  FOR EACH ROW EXECUTE FUNCTION public.record_atlas_access_request();
