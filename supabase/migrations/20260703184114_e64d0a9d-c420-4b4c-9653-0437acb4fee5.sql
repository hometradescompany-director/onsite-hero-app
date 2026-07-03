
CREATE POLICY "Staff read entity-attachments" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'entity-attachments' AND public.is_staff(auth.uid()));
CREATE POLICY "Staff write entity-attachments" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'entity-attachments' AND public.is_staff(auth.uid()));
CREATE POLICY "Staff update entity-attachments" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'entity-attachments' AND public.is_staff(auth.uid()))
  WITH CHECK (bucket_id = 'entity-attachments' AND public.is_staff(auth.uid()));
CREATE POLICY "Staff delete entity-attachments" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'entity-attachments' AND public.is_staff(auth.uid()));
