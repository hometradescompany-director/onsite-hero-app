// Native CRUD — Iris Attractor Current scaffold. Editor-local, presentation-only, SYNTHETIC state.
// No server calls, no customer data, no persistence beyond this browser tab's session storage.
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useReducer, useState, type FormEvent } from "react";
import { PageHeader } from "@/components/PageHeader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { AGENTS } from "@/modules/software/registry";
import {
  DEMO_STORAGE_KEY, NOTE_MAX, TITLE_MAX, demoReducer, parseStored, validateDraft, type DemoRecord,
} from "@/modules/native-crud/demo-store";

export const Route = createFileRoute("/_app/more/native-crud")({
  head: () => ({
    meta: [
      { title: "Native CRUD (synthetic scaffold) — Atlas" },
      { name: "description", content: "Atlas Native CRUD scaffold using synthetic local demo records only." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: NativeCrudPage,
});

type Status = "loading" | "ready" | "error";

function NativeCrudPage() {
  const [status, setStatus] = useState<Status>("loading");
  const [records, dispatch] = useReducer(demoReducer, [] as DemoRecord[]);
  const [editing, setEditing] = useState<DemoRecord | null>(null);
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    const parsed = parseStored(window.sessionStorage.getItem(DEMO_STORAGE_KEY));
    if (parsed === null) { setStatus("error"); return; }
    parsed.slice().reverse().forEach((r) => dispatch({ type: "create", record: r }));
    setStatus("ready");
  }, []);
  useEffect(() => {
    if (status === "ready") window.sessionStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(records));
  }, [records, status]);

  const clearForm = () => { setEditing(null); setTitle(""); setNote(""); setErrors([]); };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v = validateDraft(title, note);
    setErrors(v);
    if (v.length) return;
    const at = new Date().toISOString();
    if (editing) dispatch({ type: "update", id: editing.id, title, note, at });
    else dispatch({ type: "create", record: { id: crypto.randomUUID(), title, note, updatedAt: at } });
    clearForm();
  };

  return (
    <div className="pb-6">
      <PageHeader title="Native CRUD" subtitle="Scaffold · synthetic demo state" back="/more" />
      <div className="px-4 pt-4 space-y-4">
        <Alert role="note">
          <AlertTitle>Synthetic demo only</AlertTitle>
          <AlertDescription>
            Records here are fake, stay in this browser tab, and are never sent to Atlas. No live data or agent is connected.
          </AlertDescription>
        </Alert>
        <Tabs defaultValue="records">
          <TabsList aria-label="Native CRUD sections">
            <TabsTrigger value="records">Records</TabsTrigger>
            <TabsTrigger value="agents">Agents</TabsTrigger>
          </TabsList>

          <TabsContent value="records" className="space-y-4">
            {status === "loading" && <p role="status" className="text-sm text-muted-foreground">Loading demo records…</p>}
            {status === "error" && (
              <Alert variant="destructive" role="alert">
                <AlertTitle>Demo state could not be read</AlertTitle>
                <AlertDescription className="space-y-2">
                  <p>The saved demo records in this tab are malformed.</p>
                  <Button size="sm" variant="outline" onClick={() => {
                    window.sessionStorage.removeItem(DEMO_STORAGE_KEY); dispatch({ type: "reset" }); setStatus("ready");
                  }}>Reset demo records</Button>
                </AlertDescription>
              </Alert>
            )}
            {status === "ready" && (
              <>
                <form onSubmit={submit} noValidate className="space-y-3 rounded-lg border border-border p-3" aria-label={editing ? "Edit demo record" : "Create demo record"}>
                  <div className="space-y-1">
                    <Label htmlFor="crud-title">Title</Label>
                    <Input id="crud-title" value={title} maxLength={TITLE_MAX + 20} onChange={(e) => setTitle(e.target.value)}
                      aria-invalid={errors.length > 0} aria-describedby={errors.length ? "crud-errors" : undefined} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="crud-note">Note <span className="text-muted-foreground">(optional, {NOTE_MAX} max)</span></Label>
                    <Textarea id="crud-note" value={note} onChange={(e) => setNote(e.target.value)} rows={3} />
                  </div>
                  {errors.length > 0 && (
                    <ul id="crud-errors" role="alert" className="text-sm text-destructive list-disc pl-5">
                      {errors.map((m) => <li key={m}>{m}</li>)}
                    </ul>
                  )}
                  <div className="flex gap-2">
                    <Button type="submit">{editing ? "Save changes" : "Create record"}</Button>
                    {editing && <Button type="button" variant="ghost" onClick={clearForm}>Cancel</Button>}
                  </div>
                </form>

                {records.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No demo records yet. Create one above.</p>
                ) : (
                  <ul className="space-y-2" aria-label="Demo records">
                    {records.map((r) => (
                      <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 rounded-lg border border-border p-3">
                        <div className="min-w-0">
                          <p className="font-medium truncate">{r.title}</p>
                          {r.note && <p className="text-sm text-muted-foreground break-words">{r.note}</p>}
                        </div>
                        <div className="flex gap-1 shrink-0">
                          <Button size="sm" variant="outline" aria-label={`Edit ${r.title}`}
                            onClick={() => { setEditing(r); setTitle(r.title); setNote(r.note); setErrors([]); }}>Edit</Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button size="sm" variant="destructive" aria-label={`Delete ${r.title}`}>Delete</Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Delete “{r.title}”?</AlertDialogTitle>
                                <AlertDialogDescription>This removes the synthetic record from this tab. It cannot be undone.</AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Keep it</AlertDialogCancel>
                                <AlertDialogAction onClick={() => { dispatch({ type: "delete", id: r.id }); if (editing?.id === r.id) clearForm(); }}>Delete</AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </TabsContent>

          <TabsContent value="agents" className="space-y-2">
            <p className="text-sm text-muted-foreground">Read-only view of declared software agents. Selecting or talking to agents is not connected yet.</p>
            <ul className="space-y-2">
              {AGENTS.map((a) => (
                <li key={a.id} className="rounded-lg border border-border p-3">
                  <p className="font-medium">{a.name}</p>
                  <p className="text-xs text-muted-foreground">Declared authority: {a.currentAuthority}</p>
                </li>
              ))}
            </ul>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
