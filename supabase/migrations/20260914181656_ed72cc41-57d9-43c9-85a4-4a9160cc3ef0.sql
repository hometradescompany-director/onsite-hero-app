DROP INDEX IF EXISTS public.properties_address_hash_uniq;
CREATE UNIQUE INDEX properties_org_address_hash_uniq ON public.properties (organisation_id, address_hash);