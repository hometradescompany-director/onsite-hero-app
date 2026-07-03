// Universal entity-core — types shared by notes, attachments and links.
export type EntityKind =
  | "customer" | "property" | "quote" | "invoice" | "job"
  | "asset" | "assembly" | "quote_module" | "material" | "supplier"
  | "document" | "communication" | "lead" | string;

export interface EntityRef { kind: EntityKind; id: string }

export interface EntityNoteRow {
  id: string;
  entity_kind: string;
  entity_id: string;
  note_text: string;
  note_type: string;
  pinned: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface EntityAttachmentRow {
  id: string;
  entity_kind: string;
  entity_id: string;
  file_url: string;
  file_name: string | null;
  file_type: string | null;
  category: string;
  caption: string | null;
  uploaded_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface EntitySearchResult {
  kind: EntityKind;
  id: string;
  label: string;
  sublabel?: string | null;
}
