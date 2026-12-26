// AttachmentsPanel — universal photos/docs. Uploads to `entity-attachments`
// bucket via the browser Supabase client, then registers a row.
import { useEffect, useRef, useState } from "react";
import { File as FileIcon, ImageIcon, Trash2, Upload } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { listAttachments, createAttachment, deleteAttachment } from "../lib/attachments.functions";
import type { EntityAttachmentRow } from "../types";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const BUCKET = "entity-attachments";

export function AttachmentsPanel({
  entity_kind, entity_id, title = "Photos & documents",
}: { entity_kind: string; entity_id: string; title?: string }) {
  const [rows, setRows] = useState<EntityAttachmentRow[]>([]);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const load = useServerFn(listAttachments);
  const create = useServerFn(createAttachment);
  const remove = useServerFn(deleteAttachment);

  const refresh = () => load({ data: { entity_kind, entity_id } }).then(setRows).catch(() => {});
  useEffect(() => { void refresh(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [entity_kind, entity_id]);

  const onFile = async (file: File) => {
    setBusy(true);
    try {
      const ext = file.name.split(".").pop() ?? "bin";
      const path = `${entity_kind}/${entity_id}/${crypto.randomUUID()}.${ext}`;
      const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, file, { upsert: false });
      if (upErr) throw upErr;
      const isImage = file.type.startsWith("image/");
      await create({
        data: {
          entity_kind, entity_id,
          file_url: path, file_name: file.name, file_type: file.type,
          category: isImage ? "photo" : "document",
        },
      });
      toast.success("Uploaded");
      await refresh();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); if (fileInput.current) fileInput.current.value = ""; }
  };

  const openSigned = async (path: string) => {
    // Read with the signed-in session, never a shareable link: access is
    // re-checked on every open and stops the moment the role is removed.
    const { data, error } = await supabase.storage.from(BUCKET).download(path);
    if (error || !data) { toast.error(error?.message ?? "Failed"); return; }
    const localUrl = URL.createObjectURL(data);
    window.open(localUrl, "_blank");
    setTimeout(() => URL.revokeObjectURL(localUrl), 60_000);
  };

  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-xs uppercase tracking-wider text-muted-foreground">{title}</h2>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-muted-foreground">{rows.length}</span>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => fileInput.current?.click()}>
            <Upload className="h-3.5 w-3.5 mr-1" /> Upload
          </Button>
          <input ref={fileInput} type="file" hidden onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
        </div>
      </div>
      {rows.length === 0 ? (
        <p className="text-xs text-muted-foreground px-1 py-2">No attachments yet.</p>
      ) : (
        <div className="grid grid-cols-1 gap-2">
          {rows.map((a) => (
            <div key={a.id} className="surface rounded-2xl border border-border p-3 flex items-center gap-3">
              {a.category === "photo" ? <ImageIcon className="h-4 w-4 text-muted-foreground" /> : <FileIcon className="h-4 w-4 text-muted-foreground" />}
              <button className="flex-1 min-w-0 text-left" onClick={() => openSigned(a.file_url)}>
                <p className="text-sm font-medium truncate">{a.file_name ?? a.file_url}</p>
                <p className="text-[10px] text-muted-foreground">{new Date(a.created_at).toLocaleString()} · {a.category}</p>
              </button>
              <button className="text-muted-foreground hover:text-destructive" onClick={async () => { if (confirm("Delete attachment?")) { await remove({ data: { id: a.id } }).catch(() => {}); void refresh(); } }}>
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
