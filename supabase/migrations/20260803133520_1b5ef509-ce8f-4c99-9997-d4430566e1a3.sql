-- 1) Avatars: replace the always-true read policy with owner-scoped + staff read.
DROP POLICY IF EXISTS "av_read" ON storage.objects;

CREATE POLICY "av_owner_read" ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'avatars'
  AND (
    (auth.uid())::text = (storage.foldername(name))[1]
    OR public.is_staff(auth.uid())
  )
);

-- 2) Quote snapshots: let a signed-in customer read snapshots of their own quotes.
CREATE POLICY "Customers read own quote snapshots" ON public.quote_snapshots
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.quotes q
    JOIN public.customers c ON c.id = q.customer_id
    WHERE q.id = quote_snapshots.quote_id
      AND c.user_id = auth.uid()
      AND c.archived_at IS NULL
  )
);