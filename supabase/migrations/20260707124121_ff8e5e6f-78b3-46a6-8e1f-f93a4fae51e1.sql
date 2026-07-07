
-- Tighten SELECT on property_assets and property_components to staff or the owning customer.
DROP POLICY IF EXISTS "Authenticated can view property_assets" ON public.property_assets;
CREATE POLICY "Staff or owning customer can view property_assets"
  ON public.property_assets FOR SELECT TO authenticated
  USING (
    public.is_staff(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.customer_properties cp
      JOIN public.customers c ON c.id = cp.customer_id
      WHERE cp.property_id = property_assets.property_id
        AND c.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Authenticated can view property_components" ON public.property_components;
CREATE POLICY "Staff or owning customer can view property_components"
  ON public.property_components FOR SELECT TO authenticated
  USING (
    public.is_staff(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.customer_properties cp
      JOIN public.customers c ON c.id = cp.customer_id
      WHERE cp.property_id = property_components.property_id
        AND c.user_id = auth.uid()
    )
  );
