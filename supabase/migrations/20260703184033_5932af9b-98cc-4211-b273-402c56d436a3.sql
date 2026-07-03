
-- Universal notes attachable to any entity
CREATE TABLE public.entity_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_kind text NOT NULL,
  entity_id uuid NOT NULL,
  note_text text NOT NULL,
  note_type text NOT NULL DEFAULT 'general',
  pinned boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX entity_notes_entity_idx ON public.entity_notes(entity_kind, entity_id, pinned DESC, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.entity_notes TO authenticated;
GRANT ALL ON public.entity_notes TO service_role;
ALTER TABLE public.entity_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage entity_notes" ON public.entity_notes
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));
CREATE TRIGGER entity_notes_updated_at BEFORE UPDATE ON public.entity_notes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Universal attachments (photos/documents) attachable to any entity
CREATE TABLE public.entity_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_kind text NOT NULL,
  entity_id uuid NOT NULL,
  file_url text NOT NULL,
  file_name text,
  file_type text,
  category text NOT NULL DEFAULT 'document',
  caption text,
  uploaded_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX entity_attachments_entity_idx ON public.entity_attachments(entity_kind, entity_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.entity_attachments TO authenticated;
GRANT ALL ON public.entity_attachments TO service_role;
ALTER TABLE public.entity_attachments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage entity_attachments" ON public.entity_attachments
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));
CREATE TRIGGER entity_attachments_updated_at BEFORE UPDATE ON public.entity_attachments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Emit steward events for notes + attachments
CREATE OR REPLACE FUNCTION public.emit_entity_note_event()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_verb text; v_row record;
BEGIN
  IF TG_OP='INSERT' THEN v_verb:='created'; v_row:=NEW;
  ELSIF TG_OP='DELETE' THEN v_verb:='deleted'; v_row:=OLD;
  ELSE v_verb:='updated'; v_row:=NEW; END IF;
  INSERT INTO public.system_events (name, pillar, cell_kind, cell_id, payload)
  VALUES ('note.'||v_verb, 'steward', v_row.entity_kind, v_row.entity_id::text,
          jsonb_build_object('note_id', v_row.id, 'note_type', v_row.note_type, 'pinned', v_row.pinned));
  RETURN CASE WHEN TG_OP='DELETE' THEN OLD ELSE NEW END;
END $$;
CREATE TRIGGER entity_notes_emit AFTER INSERT OR UPDATE OR DELETE ON public.entity_notes
  FOR EACH ROW EXECUTE FUNCTION public.emit_entity_note_event();

CREATE OR REPLACE FUNCTION public.emit_entity_attachment_event()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_verb text; v_row record;
BEGIN
  IF TG_OP='INSERT' THEN v_verb:='created'; v_row:=NEW;
  ELSIF TG_OP='DELETE' THEN v_verb:='deleted'; v_row:=OLD;
  ELSE v_verb:='updated'; v_row:=NEW; END IF;
  INSERT INTO public.system_events (name, pillar, cell_kind, cell_id, payload)
  VALUES ('attachment.'||v_verb, 'steward', v_row.entity_kind, v_row.entity_id::text,
          jsonb_build_object('attachment_id', v_row.id, 'category', v_row.category, 'file_name', v_row.file_name));
  RETURN CASE WHEN TG_OP='DELETE' THEN OLD ELSE NEW END;
END $$;
CREATE TRIGGER entity_attachments_emit AFTER INSERT OR UPDATE OR DELETE ON public.entity_attachments
  FOR EACH ROW EXECUTE FUNCTION public.emit_entity_attachment_event();
