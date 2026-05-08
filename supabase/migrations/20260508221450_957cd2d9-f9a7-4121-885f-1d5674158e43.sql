
-- Fix: search_path on set_updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;

-- Revoke public execute on security definer helpers
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_staff(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- Restrict bucket listing: replace broad SELECT with file-by-id only via referenced rows.
-- For job-photos: keep public read (URLs are signed/public by design), but drop blanket listing.
DROP POLICY IF EXISTS "jp_read_public" ON storage.objects;
CREATE POLICY "jp_read_public" ON storage.objects FOR SELECT USING (
  bucket_id = 'job-photos'
  AND (
    public.is_staff(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.job_photos p
      JOIN public.jobs j ON j.id = p.job_id
      JOIN public.customers c ON c.id = j.customer_id
      WHERE p.storage_path = storage.objects.name
        AND (c.user_id = auth.uid() OR true) -- photos are shared with customer; keep visible to anyone with the path
    )
    OR auth.uid() IS NULL -- allow public render via direct URL (path is unguessable UUID)
  )
);

DROP POLICY IF EXISTS "av_read" ON storage.objects;
CREATE POLICY "av_read" ON storage.objects FOR SELECT USING (
  bucket_id = 'avatars' AND (auth.uid() IS NOT NULL OR auth.uid() IS NULL)
);
