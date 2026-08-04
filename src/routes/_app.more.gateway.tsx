// Atlas Gateway Console — the human view of the customs gate.
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  Boxes, KeyRound, ShieldCheck, ShieldOff, Inbox, Radio, Plus, Copy, Ban,
} from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { HtcCard, MetricCard, SectionHeader } from "@/components/htc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  GATEWAY_VERBS, grantGatewayCapability, isCapabilityActive, issueGatewayToken,
  listGatewayClients, listGatewayProposals, listGatewayTraffic, registerGatewayClient,
  reviewGatewayProposal, revokeGatewayCapability, revokeGatewayToken, setGatewayClientStatus,
  type GatewayVerb,
} from "@/modules/gateway";

export const Route = createFileRoute("/_app/more/gateway")({
  component: GatewayConsole,
  head: () => ({
    meta: [
      { title: "Atlas Gateway — Atlas Hub" },
      { name: "description", content: "Capability grants, access tokens, context capsules and the proposal queue for every external system that meets Atlas." },
      { property: "og:title", content: "Atlas Gateway — Atlas Hub" },
      { property: "og:description", content: "The customs gate: models read through Atlas, reason beside Atlas, and propose into Atlas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const SUBJECT_SUGGESTIONS = ["capability", "continuity", "property", "customer", "job", "event", "observation", "proposal"];

function when(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString();
}

function GatewayConsole() {
  const fetchClients = useServerFn(listGatewayClients);
  const fetchTraffic = useServerFn(listGatewayTraffic);
  const fetchProposals = useServerFn(listGatewayProposals);
  const doRegister = useServerFn(registerGatewayClient);
  const doStatus = useServerFn(setGatewayClientStatus);
  const doGrant = useServerFn(grantGatewayCapability);
  const doRevokeCap = useServerFn(revokeGatewayCapability);
  const doIssue = useServerFn(issueGatewayToken);
  const doRevokeToken = useServerFn(revokeGatewayToken);
  const doReview = useServerFn(reviewGatewayProposal);
  const qc = useQueryClient();

  const clients = useQuery({ queryKey: ["gateway.clients"], queryFn: () => fetchClients() });
  const traffic = useQuery({ queryKey: ["gateway.traffic"], queryFn: () => fetchTraffic(), refetchInterval: 30_000 });
  const proposals = useQuery({ queryKey: ["gateway.proposals"], queryFn: () => fetchProposals() });

  const [slug, setSlug] = useState("");
  const [name, setName] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [verb, setVerb] = useState<GatewayVerb>("read");
  const [subjectKind, setSubjectKind] = useState("continuity");
  const [freshToken, setFreshToken] = useState<string | null>(null);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["gateway.clients"] });
    qc.invalidateQueries({ queryKey: ["gateway.traffic"] });
    qc.invalidateQueries({ queryKey: ["gateway.proposals"] });
  };

  const mutate = <T,>(fn: (input: T) => Promise<unknown>, success: string) =>
    useMutation({
      mutationFn: fn,
      onSuccess: () => { toast.success(success); invalidate(); },
      onError: (e: Error) => toast.error(e.message),
    });

  const register = mutate((i: { slug: string; name: string }) => doRegister({ data: i }), "Client registered");
  const status = mutate((i: { id: string; status: "active" | "suspended" | "revoked" }) => doStatus({ data: i }), "Status updated");
  const grant = mutate((i: { clientId: string; verb: GatewayVerb; subjectKind: string }) => doGrant({ data: i }), "Capability granted");
  const revokeCap = mutate((i: { id: string }) => doRevokeCap({ data: i }), "Capability revoked");
  const revokeToken = mutate((i: { id: string }) => doRevokeToken({ data: i }), "Token revoked");
  const review = mutate(
    (i: { id: string; decision: "accepted" | "rejected" | "returned" }) => doReview({ data: i }),
    "Decision recorded",
  );

  const issue = useMutation({
    mutationFn: (i: { clientId: string }) => doIssue({ data: i }),
    onSuccess: (res: any) => { setFreshToken(res.token); toast.success("Token issued — copy it now"); invalidate(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const rows = clients.data?.clients ?? [];
  const caps = clients.data?.capabilities ?? [];
  const tokens = clients.data?.tokens ?? [];
  const requests = traffic.data?.requests ?? [];
  const pending = (proposals.data?.rows ?? []).filter((p) => p.status === "pending");

  const refusalRate = useMemo(() => {
    if (!requests.length) return 0;
    return Math.round((requests.filter((r) => !r.allowed).length / requests.length) * 100);
  }, [requests]);

  const activeClient = rows.find((c) => c.id === selected) ?? null;

  return (
    <div className="space-y-6 pb-24">
      <PageHeader
        title="Atlas Gateway"
        description="Models may read through Atlas, reason beside Atlas, and propose into Atlas. They do not silently rewrite Atlas."
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard icon={Boxes} label="Clients" value={String(rows.length)} />
        <MetricCard icon={ShieldCheck} label="Active grants" value={String(caps.filter((c) => isCapabilityActive(c)).length)} />
        <MetricCard icon={Radio} label="Refusal rate" value={`${refusalRate}%`} />
        <MetricCard icon={Inbox} label="Pending proposals" value={String(pending.length)} />
      </div>

      <HtcCard>
        <SectionHeader title="Register a client" subtitle="Every external system that meets Atlas is a first-class identity." />
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input placeholder="slug (e.g. research-model)" value={slug} onChange={(e) => setSlug(e.target.value)} />
          <Input placeholder="Display name" value={name} onChange={(e) => setName(e.target.value)} />
          <Button
            onClick={() => register.mutate({ slug, name }, { onSuccess: () => { setSlug(""); setName(""); } })}
            disabled={!slug.trim() || !name.trim() || register.isPending}
          >
            <Plus className="mr-1 h-4 w-4" /> Register
          </Button>
        </div>
      </HtcCard>

      <HtcCard>
        <SectionHeader title="Clients" subtitle="Deny by default. A client can only do what it has been explicitly granted." />
        <div className="space-y-3">
          {rows.length === 0 && <p className="text-sm text-muted-foreground">No clients registered yet.</p>}
          {rows.map((client) => {
            const clientCaps = caps.filter((c) => c.client_id === client.id);
            const clientTokens = tokens.filter((t) => t.client_id === client.id && !t.revoked_at);
            const open = selected === client.id;
            return (
              <div key={client.id} className="rounded-xl border border-border/60 bg-card/40 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button className="text-left" onClick={() => setSelected(open ? null : client.id)}>
                    <p className="font-medium">{client.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {client.slug} · {client.kind} · {clientCaps.filter((c) => isCapabilityActive(c)).length} grants · {clientTokens.length} live tokens
                    </p>
                  </button>
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full border px-2 py-0.5 text-xs ${
                      client.status === "active"
                        ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-400"
                        : "border-amber-500/30 bg-amber-500/15 text-amber-400"
                    }`}>{client.status}</span>
                    <Button variant="ghost" size="sm" onClick={() => issue.mutate({ clientId: client.id })}>
                      <KeyRound className="mr-1 h-4 w-4" /> Issue token
                    </Button>
                    <Button
                      variant="ghost" size="sm"
                      onClick={() => status.mutate({ id: client.id, status: client.status === "active" ? "suspended" : "active" })}
                    >
                      {client.status === "active" ? <ShieldOff className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>

                {open && (
                  <div className="mt-4 space-y-4 border-t border-border/60 pt-4">
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <select
                        className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                        value={verb} onChange={(e) => setVerb(e.target.value as GatewayVerb)}
                      >
                        {GATEWAY_VERBS.map((v) => <option key={v} value={v}>{v}</option>)}
                      </select>
                      <Input
                        list="gateway-subjects" placeholder="subject kind"
                        value={subjectKind} onChange={(e) => setSubjectKind(e.target.value)}
                      />
                      <datalist id="gateway-subjects">
                        {SUBJECT_SUGGESTIONS.map((s) => <option key={s} value={s} />)}
                      </datalist>
                      <Button
                        variant="secondary"
                        onClick={() => grant.mutate({ clientId: client.id, verb, subjectKind })}
                        disabled={!subjectKind.trim() || grant.isPending}
                      >
                        Grant
                      </Button>
                    </div>

                    <div className="space-y-1">
                      {clientCaps.map((cap) => (
                        <div key={cap.id} className="flex items-center justify-between rounded-lg bg-muted/30 px-3 py-2 text-sm">
                          <span className={isCapabilityActive(cap) ? "" : "text-muted-foreground line-through"}>
                            {cap.verb}:{cap.subject_kind}
                            <span className="ml-2 text-xs text-muted-foreground">expires {when(cap.expires_at)}</span>
                          </span>
                          {isCapabilityActive(cap) && (
                            <Button variant="ghost" size="sm" onClick={() => revokeCap.mutate({ id: cap.id })}>
                              <Ban className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      ))}
                      {clientCaps.length === 0 && (
                        <p className="text-sm text-muted-foreground">No grants — this client can do nothing.</p>
                      )}
                    </div>

                    <div className="space-y-1">
                      {tokens.filter((t) => t.client_id === client.id).map((token) => (
                        <div key={token.id} className="flex items-center justify-between rounded-lg bg-muted/20 px-3 py-2 text-xs">
                          <span className={token.revoked_at ? "text-muted-foreground line-through" : ""}>
                            {token.token_prefix}… · expires {when(token.expires_at)} · last used {when(token.last_used_at)}
                          </span>
                          {!token.revoked_at && (
                            <Button variant="ghost" size="sm" onClick={() => revokeToken.mutate({ id: token.id })}>
                              <Ban className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </HtcCard>

      {freshToken && (
        <HtcCard>
          <SectionHeader title="New token" subtitle="Shown once. Atlas stores only its hash." />
          <div className="flex items-center gap-2">
            <code className="flex-1 overflow-x-auto rounded-md bg-muted/40 px-3 py-2 text-xs">{freshToken}</code>
            <Button
              variant="secondary"
              onClick={() => { navigator.clipboard.writeText(freshToken); toast.success("Copied"); }}
            >
              <Copy className="h-4 w-4" />
            </Button>
            <Button variant="ghost" onClick={() => setFreshToken(null)}>Done</Button>
          </div>
        </HtcCard>
      )}

      <HtcCard>
        <SectionHeader title="Proposal queue" subtitle="Nothing is applied automatically. A decision is recorded, then acted on deliberately." />
        <div className="space-y-2">
          {(proposals.data?.rows ?? []).length === 0 && (
            <p className="text-sm text-muted-foreground">No proposals have been submitted.</p>
          )}
          {(proposals.data?.rows ?? []).map((p) => (
            <div key={p.id} className="rounded-xl border border-border/60 bg-card/40 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-medium">{p.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {p.kind} · risk {p.risk} · {when(p.created_at)} · {p.status}
                  </p>
                </div>
                {p.status === "pending" && (
                  <div className="flex gap-2">
                    <Button size="sm" variant="secondary" onClick={() => review.mutate({ id: p.id, decision: "accepted" })}>Accept</Button>
                    <Button size="sm" variant="ghost" onClick={() => review.mutate({ id: p.id, decision: "returned" })}>Return</Button>
                    <Button size="sm" variant="ghost" onClick={() => review.mutate({ id: p.id, decision: "rejected" })}>Reject</Button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </HtcCard>

      <HtcCard>
        <SectionHeader title="Traffic" subtitle="Refusals are as auditable as successes." />
        <div className="space-y-1">
          {requests.length === 0 && <p className="text-sm text-muted-foreground">No gateway traffic yet.</p>}
          {requests.slice(0, 30).map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/20 px-3 py-2 text-xs">
              <span className="font-mono">{r.method} {r.path}</span>
              <span className={r.allowed ? "text-emerald-400" : "text-red-400"}>
                {r.allowed ? "served" : `refused · ${r.refusal_stage} · ${r.refusal_reason}`}
              </span>
              <span className="text-muted-foreground">{when(r.created_at)}</span>
            </div>
          ))}
        </div>
      </HtcCard>
    </div>
  );
}
