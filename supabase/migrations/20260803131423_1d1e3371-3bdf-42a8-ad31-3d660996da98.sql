DROP POLICY IF EXISTS "iu_customer_rw" ON storage.objects;
CREATE POLICY "iu_customer_rw" ON storage.objects FOR ALL TO authenticated
USING (
  bucket_id = 'inspiration-uploads'
  AND EXISTS (
    SELECT 1 FROM public.customers c
    WHERE c.user_id = auth.uid()
      AND (storage.foldername(storage.objects.name))[1] = c.id::text
  )
)
WITH CHECK (
  bucket_id = 'inspiration-uploads'
  AND EXISTS (
    SELECT 1 FROM public.customers c
    WHERE c.user_id = auth.uid()
      AND (storage.foldername(storage.objects.name))[1] = c.id::text
  )
);

DROP POLICY IF EXISTS "jd_customer_read" ON storage.objects;
CREATE POLICY "jd_customer_read" ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'job-documents'
  AND EXISTS (
    SELECT 1 FROM public.customers c
    WHERE c.user_id = auth.uid()
      AND (storage.foldername(storage.objects.name))[1] = c.id::text
  )
);

DROP POLICY IF EXISTS "research_snapshots_staff" ON storage.objects;
CREATE POLICY "research_snapshots_staff" ON storage.objects FOR ALL TO authenticated
USING (bucket_id = 'research-snapshots' AND public.is_staff(auth.uid()))
WITH CHECK (bucket_id = 'research-snapshots' AND public.is_staff(auth.uid()));