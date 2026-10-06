CREATE TYPE public.codex_document_status AS ENUM ('accepted', 'refused');

CREATE TABLE public.codex_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organisations(id),
  contract_version text NOT NULL,
  unit_id text,
  body jsonb NOT NULL,
  status public.codex_document_status NOT NULL,
  refusal_reasons jsonb NOT NULL DEFAULT '[]'::jsonb,
  provenance jsonb,
  submitted_by uuid NOT NULL DEFAULT auth.uid(),
  supersedes_id uuid REFERENCES public.codex_documents(id),
  content_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT codex_documents_org_hash_unique UNIQUE (organization_id, content_hash),
  CONSTRAINT codex_documents_refusal_consistent CHECK (
    (status = 'accepted' AND jsonb_array_length(refusal_reasons) = 0)
    OR (status = 'refused' AND jsonb_array_length(refusal_reasons) > 0)
  ),
  CONSTRAINT codex_documents_no_authority CHECK (NOT (body ? 'grants_authority') OR body->'grants_authority' = 'false'::jsonb)
);
COMMENT ON TABLE public.codex_documents IS 'Append-only Hub Tech Codex submissions (hub-tech-codex/v1). Vocabulary + provenance only; never grants authority. Supersession is a new row pointing at the old one.';

CREATE INDEX codex_documents_org_created_idx ON public.codex_documents (organization_id, created_at DESC);
CREATE INDEX codex_documents_supersedes_idx ON public.codex_documents (supersedes_id);

GRANT SELECT, INSERT ON public.codex_documents TO authenticated;
GRANT ALL ON public.codex_documents TO service_role;

ALTER TABLE public.codex_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members read codex documents in their organisation"
  ON public.codex_documents FOR SELECT TO authenticated
  USING (public.is_org_member(auth.uid(), organization_id));

CREATE POLICY "Members submit codex documents into their active organisation"
  ON public.codex_documents FOR INSERT TO authenticated
  WITH CHECK (
    submitted_by = auth.uid()
    AND organization_id = public.active_organisation_id(auth.uid())
    AND (supersedes_id IS NULL OR EXISTS (
      SELECT 1 FROM public.codex_documents prior
      WHERE prior.id = supersedes_id AND prior.organization_id = codex_documents.organization_id
    ))
  );

CREATE OR REPLACE FUNCTION public.emit_codex_document_event()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.system_events (name, pillar, cell_kind, cell_id, actor_user_id, payload)
  VALUES ('codex.document.submitted', 'evidence', 'codex_document', NEW.id, NEW.submitted_by,
    jsonb_build_object('organization_id', NEW.organization_id, 'unit_id', NEW.unit_id, 'content_hash', NEW.content_hash));
  INSERT INTO public.system_events (name, pillar, cell_kind, cell_id, actor_user_id, payload)
  VALUES ('codex.document.' || NEW.status::text, 'evidence', 'codex_document', NEW.id, NEW.submitted_by,
    jsonb_build_object('organization_id', NEW.organization_id, 'refusal_reasons', NEW.refusal_reasons));
  IF NEW.supersedes_id IS NOT NULL THEN
    INSERT INTO public.system_events (name, pillar, cell_kind, cell_id, actor_user_id, payload)
    VALUES ('codex.document.superseded', 'evidence', 'codex_document', NEW.supersedes_id, NEW.submitted_by,
      jsonb_build_object('organization_id', NEW.organization_id, 'superseded_by', NEW.id));
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER codex_documents_emit_event
  AFTER INSERT ON public.codex_documents
  FOR EACH ROW EXECUTE FUNCTION public.emit_codex_document_event();