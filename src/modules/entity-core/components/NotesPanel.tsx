// NotesPanel — universal notes for any entity. Reads/writes entity_notes.
import { useEffect, useState } from "react";
import { Pin, Trash2, Plus } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { listNotes, createNote, deleteNote, updateNote } from "../lib/notes.functions";
import type { EntityNoteRow } from "../types";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

export function NotesPanel({
  entity_kind, entity_id, title = "Notes",
}: { entity_kind: string; entity_id: string; title?: string }) {
  const [notes, setNotes] = useState<EntityNoteRow[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useServerFn(listNotes);
  const create = useServerFn(createNote);
  const remove = useServerFn(deleteNote);
  const update = useServerFn(updateNote);

  const refresh = () => load({ data: { entity_kind, entity_id } }).then(setNotes).catch(() => {});
  useEffect(() => { void refresh(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [entity_kind, entity_id]);

  const add = async () => {
    if (!text.trim()) return;
    setBusy(true);
    try {
      await create({ data: { entity_kind, entity_id, note_text: text } });
      setText("");
      await refresh();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-xs uppercase tracking-wider text-muted-foreground">{title}</h2>
        <span className="text-[10px] text-muted-foreground">{notes.length}</span>
      </div>
      <div className="surface rounded-2xl border border-border p-3 space-y-2">
        <Textarea
          value={text} onChange={(e) => setText(e.target.value)}
          placeholder="Add a note…" rows={2}
          className="resize-none text-sm"
        />
        <div className="flex justify-end">
          <Button size="sm" onClick={add} disabled={busy || !text.trim()}>
            <Plus className="h-3.5 w-3.5 mr-1" /> Add note
          </Button>
        </div>
      </div>
      {notes.length === 0 ? (
        <p className="text-xs text-muted-foreground px-1 py-2">No notes yet.</p>
      ) : notes.map((n) => (
        <div key={n.id} className="surface rounded-2xl border border-border p-3">
          <div className="flex items-start gap-2">
            <p className="text-sm whitespace-pre-wrap flex-1">{n.note_text}</p>
            <button
              className="text-muted-foreground hover:text-foreground"
              onClick={async () => { await update({ data: { id: n.id, pinned: !n.pinned } }).catch(() => {}); void refresh(); }}
              title={n.pinned ? "Unpin" : "Pin"}
            >
              <Pin className={`h-3.5 w-3.5 ${n.pinned ? "text-primary fill-current" : ""}`} />
            </button>
            <button
              className="text-muted-foreground hover:text-destructive"
              onClick={async () => { if (confirm("Delete note?")) { await remove({ data: { id: n.id } }).catch(() => {}); void refresh(); } }}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="text-[10px] text-muted-foreground mt-1">{new Date(n.created_at).toLocaleString()}</p>
        </div>
      ))}
    </section>
  );
}
