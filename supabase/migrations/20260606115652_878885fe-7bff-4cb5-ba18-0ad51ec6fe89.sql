
CREATE POLICY "intake_staff_read" ON storage.objects FOR SELECT
  USING (bucket_id = 'document-intake' AND public.is_staff(auth.uid()));
CREATE POLICY "intake_staff_insert" ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'document-intake' AND public.is_staff(auth.uid()));
CREATE POLICY "intake_staff_update" ON storage.objects FOR UPDATE
  USING (bucket_id = 'document-intake' AND public.is_staff(auth.uid()));
CREATE POLICY "intake_staff_delete" ON storage.objects FOR DELETE
  USING (bucket_id = 'document-intake' AND public.is_staff(auth.uid()));
