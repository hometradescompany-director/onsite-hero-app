ALTER TABLE public.codex_documents DROP CONSTRAINT codex_documents_no_authority;
ALTER TABLE public.codex_documents ADD CONSTRAINT codex_documents_no_authority CHECK (
  status = 'refused' OR NOT (body ? 'grants_authority') OR body->'grants_authority' = 'false'::jsonb
);
COMMENT ON CONSTRAINT codex_documents_no_authority ON public.codex_documents IS 'Accepted Codex documents may never claim authority. Refused documents keep the submitted body verbatim as evidence of the refused claim.';