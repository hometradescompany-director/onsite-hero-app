DROP POLICY IF EXISTS "gd_staff_read" ON storage.objects;
DROP POLICY IF EXISTS "gd_staff_write" ON storage.objects;
DROP POLICY IF EXISTS "gd_staff_update" ON storage.objects;
DROP POLICY IF EXISTS "gd_staff_delete" ON storage.objects;

CREATE POLICY "gd_staff_read" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'generated-documents' AND public.is_staff(auth.uid()));

CREATE POLICY "gd_staff_write" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'generated-documents' AND public.is_staff(auth.uid()));

CREATE POLICY "gd_staff_update" ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'generated-documents' AND public.is_staff(auth.uid()))
WITH CHECK (bucket_id = 'generated-documents' AND public.is_staff(auth.uid()));

CREATE POLICY "gd_staff_delete" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'generated-documents' AND public.is_staff(auth.uid()));