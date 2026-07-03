// Universal notes API — one table (entity_notes) attachable to any entity.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { EntityNoteRow } from "../types";

export const listNotes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { entity_kind: string; entity_id: string; limit?: number }) => d)
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("entity_notes" as never)
      .select("*")
      .eq("entity_kind", data.entity_kind)
      .eq("entity_id", data.entity_id)
      .order("pinned", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(Math.min(Math.max(data.limit ?? 200, 1), 1000));
    if (error) throw error;
    return (rows ?? []) as EntityNoteRow[];
  });

export const createNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: {
    entity_kind: string; entity_id: string; note_text: string;
    note_type?: string; pinned?: boolean;
  }) => {
    if (!d.note_text?.trim()) throw new Error("note_text required");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("entity_notes" as never)
      .insert({
        entity_kind: data.entity_kind,
        entity_id: data.entity_id,
        note_text: data.note_text.trim(),
        note_type: data.note_type ?? "general",
        pinned: data.pinned ?? false,
        created_by: context.userId,
      } as never)
      .select("*")
      .single();
    if (error) throw error;
    return row as EntityNoteRow;
  });

export const updateNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string; note_text?: string; note_type?: string; pinned?: boolean }) => d)
  .handler(async ({ data, context }) => {
    const patch: Record<string, unknown> = {};
    if (data.note_text !== undefined) patch.note_text = data.note_text.trim();
    if (data.note_type !== undefined) patch.note_type = data.note_type;
    if (data.pinned !== undefined) patch.pinned = data.pinned;
    const { data: row, error } = await context.supabase
      .from("entity_notes" as never)
      .update(patch as never)
      .eq("id", data.id)
      .select("*")
      .single();
    if (error) throw error;
    return row as EntityNoteRow;
  });

export const deleteNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("entity_notes" as never).delete().eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });
