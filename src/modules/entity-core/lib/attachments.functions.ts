// Universal attachments API — one table (entity_attachments) for photos + docs.
// Files live in the private `entity-attachments` storage bucket; clients upload
// directly with the browser Supabase client and register the resulting path.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { EntityAttachmentRow } from "../types";

export const listAttachments = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { entity_kind: string; entity_id: string; limit?: number }) => d)
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("entity_attachments" as never)
      .select("*")
      .eq("entity_kind", data.entity_kind)
      .eq("entity_id", data.entity_id)
      .order("created_at", { ascending: false })
      .limit(Math.min(Math.max(data.limit ?? 200, 1), 1000));
    if (error) throw error;
    return (rows ?? []) as EntityAttachmentRow[];
  });

export const createAttachment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: {
    entity_kind: string; entity_id: string;
    file_url: string; file_name?: string; file_type?: string;
    category?: string; caption?: string;
  }) => {
    if (!d.file_url?.trim()) throw new Error("file_url required");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("entity_attachments" as never)
      .insert({
        entity_kind: data.entity_kind,
        entity_id: data.entity_id,
        file_url: data.file_url,
        file_name: data.file_name ?? null,
        file_type: data.file_type ?? null,
        category: data.category ?? "document",
        caption: data.caption ?? null,
        uploaded_by: context.userId,
      } as never)
      .select("*")
      .single();
    if (error) throw error;
    return row as EntityAttachmentRow;
  });

export const deleteAttachment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("entity_attachments" as never).delete().eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });
