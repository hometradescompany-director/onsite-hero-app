// Communication Intake — import SMS history, view threads, run linker.
import { pageHead } from "@/lib/site";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { PageHeader } from "@/components/PageHeader";
import { CommercialConnections } from "@/modules/communications/components/CommercialConnections";
import { importCommunications } from "@/modules/communications/lib/import.functions";
import { listCommunications } from "@/modules/communications/lib/list.functions";
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { Upload, Phone, ArrowDownLeft, ArrowUpRight, Link2, Mail } from "lucide-react";

const listCustomersForComms = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("customers").select("id,name,phone,email").order("name").limit(500);
    return data ?? [];
  });

export const Route = createFileRoute("/_app/more/communications")({
  head: () => pageHead("Communications", "Import message history and link each message to the customer it belongs to."),
  component: CommsIntakePage,
});

function CommsIntakePage() {
  const qc = useQueryClient();
  const listCustomers = useServerFn(listCustomersForComms);
  const runImport = useServerFn(importCommunications);
  const listComms = useServerFn(listCommunications);

  const customersQ = useQuery({ queryKey: ["comms-customers"], queryFn: () => listCustomers() });
  const [customerId, setCustomerId] = useState<string>("");
  const [ownPhone, setOwnPhone] = useState<string>("");
  const [fileText, setFileText] = useState<string>("");
  const [fileName, setFileName] = useState<string>("");

  const threadQ = useQuery({
    queryKey: ["comms-thread", customerId],
    queryFn: () => listComms({ data: { customer_id: customerId } }),
    enabled: !!customerId,
  });

  const importMut = useMutation({
    mutationFn: async () => runImport({ data: {
      customerId: customerId || null,
      source: fileName.toLowerCase().endsWith(".xml") ? "sms_backup_restore"
            : fileName.toLowerCase().endsWith(".json") ? "json"
            : "imazing",
      fileName, fileText, ownPhone,
    }}),
    onSuccess: (r) => {
      toast.success(`Imported ${r.inserted} new · ${r.skipped} duplicates · ${r.linked} linked`);
      qc.invalidateQueries({ queryKey: ["comms-thread"] });
      setFileText(""); setFileName("");
    },
    onError: (e: any) => toast.error(e?.message ?? "Import failed"),
  });

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFileName(f.name);
    setFileText(await f.text());
  };

  return (
    <div>
      <PageHeader title="Communication Intake" subtitle="SMS history · live Twilio · timeline" back="/more" />
      <div className="px-4 pt-4 space-y-4">
        <Link to="/more/email-intake" data-testid="comms-email-intake-link" className="surface rounded-2xl p-4 border border-border shadow-card flex items-center gap-3">
          <Mail className="size-4 shrink-0" />
          <span className="min-w-0">
            <span className="block text-sm font-semibold">Gmail — email enquiries</span>
            <span className="block text-xs text-muted-foreground">Open, read and reply to inbound mail; approve which enquiries become leads</span>
          </span>
        </Link>
        <CommercialConnections />
        <div className="surface rounded-2xl p-4 border border-border shadow-card space-y-3">
          <div className="text-sm font-semibold flex items-center gap-2">
            <Upload className="size-4" /> Import SMS history
          </div>
          <label className="block text-xs text-muted-foreground">Customer</label>
          <select
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
          >
            <option value="">— select customer —</option>
            {(customersQ.data ?? []).map((c: any) => (
              <option key={c.id} value={c.id}>{c.name} {c.phone ? `· ${c.phone}` : ""}</option>
            ))}
          </select>

          <label className="block text-xs text-muted-foreground">Your phone (optional · for CSV direction detection)</label>
          <input
            value={ownPhone} onChange={(e) => setOwnPhone(e.target.value)}
            placeholder="+61…"
            className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
          />

          <label className="block text-xs text-muted-foreground">
            Export file (XML from SMS Backup &amp; Restore, CSV from iMazing, or generic JSON)
          </label>
          <input type="file" accept=".xml,.csv,.json,.txt" onChange={onFile}
            className="w-full text-sm" />
          {fileName ? <div className="text-xs text-muted-foreground">{fileName} · {Math.round(fileText.length/1024)} KB</div> : null}

          <button
            disabled={!customerId || !fileText || importMut.isPending}
            onClick={() => importMut.mutate()}
            className="w-full py-2.5 rounded-xl gradient-primary text-primary-foreground text-sm font-semibold disabled:opacity-50"
          >
            {importMut.isPending ? "Importing…" : "Import & auto-link"}
          </button>
        </div>

        {customerId ? (
          <div className="surface rounded-2xl p-4 border border-border shadow-card space-y-2">
            <div className="text-sm font-semibold flex items-center gap-2">
              <Phone className="size-4" /> Thread ({threadQ.data?.length ?? 0})
            </div>
            <div className="max-h-[60vh] overflow-auto space-y-2 pt-2">
              {(threadQ.data ?? []).map((m: any) => (
                <div key={m.id} className={`rounded-xl border border-border p-3 text-sm ${m.direction === "outbound" ? "bg-primary/5" : "bg-secondary/40"}`}>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      {m.direction === "outbound" ? <ArrowUpRight className="size-3" /> : <ArrowDownLeft className="size-3" />}
                      {m.channel} · {new Date(m.occurred_at).toLocaleString()}
                    </span>
                    {m.communication_links?.length ? (
                      <span className="flex items-center gap-1 text-primary">
                        <Link2 className="size-3" /> {m.communication_links.length}
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-1 whitespace-pre-wrap">{m.body}</div>
                  {m.communication_links?.length ? (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {m.communication_links.map((l: any) => (
                        <span key={l.id} className="text-[10px] uppercase tracking-wide rounded-full bg-primary/10 px-2 py-0.5">
                          {l.target_kind} · {Math.round(l.confidence * 100)}%
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))}
              {!threadQ.data?.length ? <div className="text-xs text-muted-foreground">No messages yet — import a file above.</div> : null}
            </div>
          </div>
        ) : null}

        <div className="surface rounded-2xl p-4 border border-border shadow-card text-xs text-muted-foreground space-y-1">
          <div className="font-semibold text-foreground">Live SMS (Twilio)</div>
          <div>Point your Twilio number's incoming-message webhook at:</div>
          <code className="block break-all text-[11px] bg-secondary/40 rounded p-2">
            {typeof window !== "undefined" ? window.location.origin : ""}/api/public/twilio-sms
          </code>
          <div>Add the <code>TWILIO_AUTH_TOKEN</code> secret so signatures verify.</div>
        </div>
      </div>
    </div>
  );
}
