-- Properties: restrict SELECT to staff or linked customers.
DROP POLICY IF EXISTS "Authenticated can view properties" ON public.properties;
CREATE POLICY "Staff or linked customer can view properties" ON public.properties
  FOR SELECT TO authenticated
  USING (
    public.is_staff(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.customer_properties cp
      JOIN public.customers c ON c.id = cp.customer_id
      WHERE cp.property_id = properties.id
        AND cp.valid_to IS NULL
        AND c.user_id = auth.uid()
    )
  );

-- customer_properties: restrict SELECT to staff or the customer on the row.
DROP POLICY IF EXISTS "Authenticated can view customer_properties" ON public.customer_properties;
CREATE POLICY "Staff or owning customer can view customer_properties" ON public.customer_properties
  FOR SELECT TO authenticated
  USING (
    public.is_staff(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.customers c
      WHERE c.id = customer_properties.customer_id
        AND c.user_id = auth.uid()
    )
  );

-- job-photos storage: remove OR true / anon read.
DROP POLICY IF EXISTS "jp_read_public" ON storage.objects;
CREATE POLICY "jp_read_scoped" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'job-photos'
    AND (
      public.is_staff(auth.uid())
      OR EXISTS (
        SELECT 1
        FROM public.job_photos p
        JOIN public.jobs j ON j.id = p.job_id
        JOIN public.customers c ON c.id = j.customer_id
        WHERE p.storage_path = storage.objects.name
          AND c.user_id = auth.uid()
      )
    )
  );