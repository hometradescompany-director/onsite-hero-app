// Home Trades email intake — review inbound enquiries and approve which become leads.
import { pageHead } from "@/lib/site";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Mail, ShieldAlert, TrendingUp } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { importEmailEnquiries, reviewEmailEnquiries } from "@/modules/communications/email-intake/intake.functions";
import { HOME_TRADES_MAILBOX } from "@/modules/communications/email-intake/policy";
import { SAVED_LEADS_KEY } from "@/modules/communications/email-intake/pipeline";

export const Route = createFileRoute("/_app/more/email-intake")({
  head: () => pageHead("Email enquiries", "Review inbound email enquiries and approve which ones become leads."),
  component: EmailIntakePage,
});

function EmailIntakePage() {
  const qc = useQueryClient();
  const review = useServerFn(reviewEmailEnquiries);
  const runImport = useServerFn(importEmailEnquiries);
  const [labelId, setLabelId] = useState<string | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());

  const reviewMut = useMutation({
    mutationFn: (v: { label: string | null; pageToken: string | null }) =>
      review({ data: { labelId: v.label, pageToken: v.pageToken } }),
    onSuccess: () => setPicked(new Set()),
    onError: () => toast.error("The mailbox could not be checked. Nothing was read."),
  });
  const importMut = useMutation({
    mutationFn: () => runImport({ data: { messageIds: [...picked], labelId } }),
    onSuccess: (r) => {
      if (!r.ok) return;
      toast.success(
        `${r.created} added to the pipeline · ${r.evidence} recorded as engineering evidence · ${r.duplicates} already there · ${r.refused + r.failed} not saved`,
      );
      void qc.invalidateQueries({ queryKey: SAVED_LEADS_KEY });
      reviewMut.mutate({ label: labelId, pageToken: null });
    },
    onError: () => toast.error("Import failed. Nothing was added."),
  });

  const data = reviewMut.data;
  const block = data && !data.ok ? data : importMut.data && !importMut.data.ok ? importMut.data : null;
  const list = data?.ok ? data : null;
  const load = (label: string | null, pageToken: string | null = null) => {
    setLabelId(label);
    reviewMut.mutate({ label, pageToken });
  };
  const engineering = list?.candidates.filter((c) => c.lane === "engineering" && !c.alreadyImported) ?? [];
  const toggle = (id: string) =>
    setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <div>
      <PageHeader title="Email enquiries" subtitle={HOME_TRADES_MAILBOX} back="/more/communications" />
      <div className="px-4 pt-4 space-y-4">
        <div className="surface rounded-2xl p-4 border border-border shadow-card space-y-3">
          <div className="text-sm font-semibold flex items-center gap-2"><Mail className="size-4" /> Review inbound enquiries</div>
          <p className="text-xs text-muted-foreground">
            Read-only. Nothing is sent, moved or marked in the mailbox. Sent mail, spam and bin are never shown.
            Only the enquiries you tick become leads; the sender, subject and date are kept, not the email itself.
            GitHub, Dependabot and build reports are never leads: ticked ones are recorded as engineering evidence
            (repository, number and result only).
          </p>
          <button
            onClick={() => load(labelId)}
            disabled={reviewMut.isPending}
            className="w-full py-2.5 rounded-xl gradient-primary text-primary-foreground text-sm font-semibold disabled:opacity-50"
          >
            {reviewMut.isPending ? "Checking mailbox…" : list ? "Check mailbox again" : "Check mailbox"}
          </button>
          {list ? (
            <label className="block text-xs text-muted-foreground">
              Show
              <select
                value={labelId ?? ""}
                onChange={(e) => load(e.target.value || null)}
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
              >
                <option value="">Inbox</option>
                {list.labels.map((l) => <option key={l.id} value={l.id}>Label: {l.name}</option>)}
              </select>
            </label>
          ) : null}
        </div>

        {block ? (
          <div role="alert" data-testid="email-intake-blocked" className="rounded-2xl p-4 border border-destructive/40 bg-destructive/10 space-y-2">
            <div className="text-sm font-semibold flex items-center gap-2"><ShieldAlert className="size-4" /> {block.title}</div>
            {block.steps.length ? (
              <ol className="list-decimal pl-5 text-xs text-muted-foreground space-y-1">
                {block.steps.map((s) => <li key={s}>{s}</li>)}
              </ol>
            ) : null}
          </div>
        ) : null}

        {list ? (
          <div className="surface rounded-2xl p-4 border border-border shadow-card space-y-2">
            <div className="text-sm font-semibold">{list.candidates.length} to review</div>
            {list.unreadable ? (
              <p role="status" data-testid="email-intake-unreadable" className="text-xs text-muted-foreground">
                {list.unreadable} message{list.unreadable === 1 ? "" : "s"} could not be read this time and {list.unreadable === 1 ? "is" : "are"} not shown. Check the mailbox again to retry.
              </p>
            ) : null}
            {engineering.length ? (
              <button
                type="button"
                onClick={() => setPicked((p) => new Set([...p, ...engineering.map((c) => c.messageId)]))}
                className="text-xs text-primary underline underline-offset-2"
              >
                Tick all {engineering.length} engineering reports
              </button>
            ) : null}
            {list.candidates.map((c) => (
              <label key={c.messageId} className={`grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-xl border border-border p-3 text-sm ${c.alreadyImported ? "opacity-60" : ""}`}>
                <input
                  type="checkbox"
                  className="mt-1"
                  disabled={c.alreadyImported}
                  checked={picked.has(c.messageId)}
                  onChange={() => toggle(c.messageId)}
                />
                <span className="min-w-0">
                  <span className="block font-medium truncate">{c.subject}</span>
                  <span className="block text-xs text-muted-foreground truncate">
                    {c.fromName ? `${c.fromName} · ` : ""}{c.fromEmail}
                    {c.receivedAt ? ` · ${new Date(c.receivedAt).toLocaleDateString()}` : ""}
                  </span>
                  {c.lane === "engineering" && c.signal ? (
                    <span className="block text-[11px] text-muted-foreground truncate">
                      Engineering report · {c.signal.kind === "ci" ? "build run" : c.signal.kind}
                      {c.signal.repository ? ` · ${c.signal.repository}` : ""}
                      {c.signal.reference ? ` #${c.signal.reference}` : ""}
                      {c.signal.outcome ? ` · ${c.signal.outcome}` : ""}
                    </span>
                  ) : null}
                  {c.alreadyImported ? (
                    <span className="text-[11px] text-primary">
                      {c.lane === "engineering" ? "Already recorded as evidence" : "Already in the pipeline"}
                    </span>
                  ) : null}
                </span>
              </label>
            ))}
            {!list.candidates.length ? <p className="text-xs text-muted-foreground">Nothing to review here.</p> : null}
            <button
              disabled={!picked.size || importMut.isPending}
              onClick={() => importMut.mutate()}
              className="w-full py-2.5 rounded-xl gradient-primary text-primary-foreground text-sm font-semibold disabled:opacity-50"
            >
              {importMut.isPending ? "Saving…" : `Save ${picked.size} selected`}
            </button>
            {list.nextPageToken ? (
              <button
                disabled={reviewMut.isPending}
                onClick={() => load(labelId, list.nextPageToken)}
                className="w-full py-2.5 rounded-xl border border-border text-sm font-semibold disabled:opacity-50"
              >
                Show older messages
              </button>
            ) : null}
          </div>
        ) : null}

        <Link to="/more/leads" className="flex items-center gap-2 text-sm text-primary px-1">
          <TrendingUp className="size-4" /> Open lead pipeline
        </Link>
      </div>
    </div>
  );
}
