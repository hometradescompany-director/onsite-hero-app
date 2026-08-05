import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  BellRing,
  CornerUpRight,
  Download,
  Eye,
  KeyRound,
  PenLine,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { getAuditTrail } from "@/lib/cosmos-audit.functions";
import { DenialAlertSubscribePanel } from "./DenialAlertSubscribePanel";
import {
  auditLinkIndex,
  auditLinksFor,
  auditLinkTarget,
  auditScopeOf,
  downloadAuditExport,
  type AuditExportFormat,
  type AuditSubjectRef,
  type CosmosNode,
} from "@/modules/cosmos";

const RANGES: Array<{ label: string; hours: number }> = [
  { label: "24h", hours: 24 },
  { label: "7d", hours: 168 },
  { label: "30d", hours: 720 },
  { label: "90d", hours: 2160 },
];

type Tab = "access" | "grants" | "denials";

const chip = (active: boolean) =>
  `shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
    active
      ? "gradient-primary border-transparent text-primary-foreground"
      : "border-border text-muted-foreground hover:text-foreground"
  }`;

function ago(iso: string) {
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (mins < 60) return `${mins}m ago`;
  if (mins < 1440) return `${Math.round(mins / 60)}h ago`;
  return `${Math.round(mins / 1440)}d ago`;
}

interface Props {
  node: CosmosNode;
  /** The whole projection, so referenced objects can be resolved to bodies. */
  universe?: CosmosNode;
  /** Travel to a referenced body on the map. */
  onJump?: (path: CosmosNode[], node: CosmosNode) => void;
  onClose: () => void;
}

export function AuditTrailDrawer({ node, universe, onJump, onClose }: Props) {
  const [hours, setHours] = useState(168);
  const [tab, setTab] = useState<Tab>("access");
  const [kindFilter, setKindFilter] = useState<"all" | "read" | "write">("all");
  const [grantFilter, setGrantFilter] = useState<"all" | "active" | "revoked" | "expired">(
    "all",
  );
  const [stageFilter, setStageFilter] = useState<string>("all");
  const [alertsOpen, setAlertsOpen] = useState(false);

  const scope = useMemo(() => auditScopeOf(node), [node]);
  const navigate = useNavigate();

  /** Address book of every body, so an audit row can travel to what it names. */
  const linkIndex = useMemo(
    () => (universe ? auditLinkIndex(universe) : new Map()),
    [universe],
  );

  const jumpTo = (nodeId: string) => {
    const target = auditLinkTarget(linkIndex, nodeId);
    if (!target || !onJump) return;
    onJump(target.path, target.node);
    onClose();
  };

  /** Chips linking a row to the real bodies it references. */
  const SubjectLinks = ({ refs }: { refs: AuditSubjectRef }) => {
    if (!universe) return null;
    const links = auditLinksFor(universe, refs);
    if (links.length === 0) return null;
    return (
      <div className="mt-1.5 flex flex-wrap gap-1">
        {links.map((l) => (
          <button
            key={l.nodeId}
            onClick={() => jumpTo(l.nodeId)}
            title={`Jump to ${l.label} on the map`}
            className="inline-flex items-center gap-1 rounded-md border border-border bg-background/60 px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground transition hover:border-primary/50 hover:text-foreground"
          >
            <CornerUpRight className="h-2.5 w-2.5" />
            {l.kindLabel}: {l.label}
          </button>
        ))}
      </div>
    );
  };
  const fetchAudit = useServerFn(getAuditTrail);

  const { data, isFetching, isError } = useQuery({
    queryKey: ["cosmos", "audit", node.id, hours],
    queryFn: () =>
      fetchAudit({
        data: {
          prefixes: scope.prefixes,
          subjects: scope.subjects,
          domainIds: scope.domains,
          sinceHours: hours,
          limit: 80,
        },
      }),
    staleTime: 30_000,
  });

  const access = (data?.access ?? []).filter(
    (a) => kindFilter === "all" || a.kind === kindFilter,
  );

  const grants = (data?.grants ?? []).filter(
    (g) => grantFilter === "all" || g.state === grantFilter,
  );

  const denials = (data?.denials ?? []).filter(
    (d) => stageFilter === "all" || d.stage === stageFilter,
  );

  /** Stages are derived from what actually refused, never a fixed list. */
  const stages = useMemo(
    () => [...new Set((data?.denials ?? []).map((d) => d.stage).filter(Boolean))].sort(),
    [data],
  );

  const TABS: Array<{ id: Tab; label: string; count: number }> = [
    { id: "access", label: "Reads / writes", count: access.length },
    { id: "grants", label: "Grants", count: grants.length },
    { id: "denials", label: "Denied", count: denials.length },
  ];

  const exportable = access.length + grants.length + denials.length > 0;

  const runExport = (format: AuditExportFormat) => {
    if (!data) return;
    const result = downloadAuditExport(
      {
        node: { id: node.id, label: node.label },
        scope,
        sinceHours: hours,
        capturedAt: data.capturedAt,
        access,
        grants,
        denials,
      },
      format,
    );
    if (result.ok) toast.success(`Exported ${result.filename}`);
    else toast.error(result.reason);
  };



  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        aria-label="Close audit trail"
        onClick={onClose}
        className="absolute inset-0 bg-background/70 backdrop-blur-sm"
      />
      <aside className="surface relative flex h-full w-full max-w-md flex-col border-l border-border shadow-glow">
        <header className="flex items-start gap-2 border-b border-border p-4">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              Audit trail
            </p>
            <h2 className="truncate text-base font-semibold">{node.label}</h2>
            <p className="text-[11px] text-muted-foreground">
              {scope.subjects.length} subject{scope.subjects.length === 1 ? "" : "s"} ·{" "}
              {scope.prefixes.length} event prefix
              {scope.prefixes.length === 1 ? "" : "es"}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close audit trail"
            className="rounded-lg p-1 text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="space-y-3 border-b border-border p-4">
          <div className="flex gap-2 overflow-x-auto">
            {RANGES.map((r) => (
              <button
                key={r.hours}
                onClick={() => setHours(r.hours)}
                className={chip(hours === r.hours)}
              >
                {r.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-4 gap-2">
            {[
              { label: "reads", value: data?.counts.reads ?? 0, icon: Eye },
              { label: "writes", value: data?.counts.writes ?? 0, icon: PenLine },
              { label: "grants", value: data?.counts.grants ?? 0, icon: KeyRound },
              { label: "denied", value: data?.counts.denials ?? 0, icon: ShieldAlert },
            ].map((s) => {
              const Icon = s.icon;
              return (
                <div
                  key={s.label}
                  className="rounded-xl border border-border bg-background/40 px-2 py-2 text-center"
                >
                  <Icon className="mx-auto mb-1 h-3.5 w-3.5 text-muted-foreground" />
                  <p className="text-base font-semibold">{s.value}</p>
                  <p className="text-[9px] uppercase tracking-wider text-muted-foreground">
                    {s.label}
                  </p>
                </div>
              );
            })}
          </div>
          <div className="flex gap-2 overflow-x-auto">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                aria-pressed={tab === t.id}
                className={chip(tab === t.id)}
              >
                {t.label} · {t.count}
              </button>
            ))}
          </div>
          {tab === "access" && (
            <div className="flex gap-2 overflow-x-auto">
              {(["all", "read", "write"] as const).map((k) => (
                <button
                  key={k}
                  onClick={() => setKindFilter(k)}
                  aria-pressed={kindFilter === k}
                  className={chip(kindFilter === k)}
                >
                  {k}
                </button>
              ))}
            </div>
          )}
          {tab === "grants" && (
            <div className="flex gap-2 overflow-x-auto">
              {(["all", "active", "revoked", "expired"] as const).map((g) => (
                <button
                  key={g}
                  onClick={() => setGrantFilter(g)}
                  aria-pressed={grantFilter === g}
                  className={chip(grantFilter === g)}
                >
                  {g}
                </button>
              ))}
            </div>
          )}
          {tab === "denials" && (
            <div className="flex gap-2 overflow-x-auto">
              {["all", ...stages].map((s) => (
                <button
                  key={s}
                  onClick={() => setStageFilter(s)}
                  aria-pressed={stageFilter === s}
                  className={chip(stageFilter === s)}
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
              Export
            </span>
            {(["csv", "json"] as const).map((f) => (
              <button
                key={f}
                onClick={() => runExport(f)}
                disabled={!exportable}
                className={`${chip(false)} inline-flex items-center gap-1 disabled:cursor-not-allowed disabled:opacity-40`}
              >
                <Download className="h-3 w-3" />
                {f.toUpperCase()}
              </button>
            ))}
            <button
              onClick={() => setAlertsOpen(true)}
              className={`${chip(false)} ml-auto inline-flex items-center gap-1 border-destructive/50 text-destructive`}
              title="Be alerted when access here is refused"
            >
              <BellRing className="h-3 w-3" />
              Alert me
            </button>
          </div>
        </div>


        <div className="flex-1 overflow-y-auto p-4">
          {isError ? (
            <p className="text-sm text-muted-foreground">
              The audit substrates could not be read right now.
            </p>
          ) : isFetching && !data ? (
            <p className="text-sm text-muted-foreground">Reading the audit substrates…</p>
          ) : tab === "access" ? (
            access.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No reads or writes recorded against this body in this window.
              </p>
            ) : (
              <ul className="space-y-2">
                {access.map((a) => (
                  <li
                    key={a.id}
                    className="rounded-xl border border-border bg-background/40 px-3 py-2"
                  >
                    <div className="flex items-center gap-2">
                      {a.kind === "read" ? (
                        <Eye className="h-3.5 w-3.5 shrink-0 text-info" />
                      ) : (
                        <PenLine className="h-3.5 w-3.5 shrink-0 text-warning" />
                      )}
                      <p className="min-w-0 flex-1 truncate font-mono text-xs">{a.label}</p>
                      <span className="shrink-0 text-[10px] text-muted-foreground">
                        {ago(a.at)}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-[11px] text-muted-foreground">
                      {a.source} · {a.detail || "no cell attribution"}
                    </p>
                    <SubjectLinks
                      refs={{ subjectKind: a.subjectKind, pillar: a.pillar }}
                    />
                  </li>
                ))}
              </ul>
            )
          ) : tab === "grants" ? (
            grants.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {grantFilter === "all"
                  ? "No capability has been granted over this body's subjects."
                  : `No ${grantFilter} grants over this body's subjects.`}
              </p>
            ) : (
              <ul className="space-y-2">
                {grants.map((g) => (
                  <li
                    key={g.id}
                    className="rounded-xl border border-border bg-background/40 px-3 py-2"
                  >
                    <div className="flex items-center gap-2">
                      <KeyRound className="h-3.5 w-3.5 shrink-0 text-primary" />
                      <p className="min-w-0 flex-1 truncate font-mono text-xs">
                        {g.verb} · {g.subjectKind}
                      </p>
                      <span
                        className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                          g.state === "active"
                            ? "bg-success/15 text-success"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {g.state}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-[11px] text-muted-foreground">
                      granted {ago(g.at)} · {g.detail}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1">
                      <SubjectLinks refs={{ subjectKind: g.subjectKind }} />
                      <button
                        onClick={() => {
                          onClose();
                          navigate({
                            to: "/more/gateway",
                            search: { capability: g.id },
                          });
                        }}
                        title="Open this capability grant in the Gateway console"
                        className="inline-flex items-center gap-1 rounded-md border border-primary/40 bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary transition hover:bg-primary/20"
                      >
                        <KeyRound className="h-2.5 w-2.5" />
                        open grant
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )
          ) : denials.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {stageFilter === "all"
                ? "No access attempt has been refused against this body in this window."
                : `No refusal at stage "${stageFilter}" in this window.`}
            </p>
          ) : (
            <ul className="space-y-2">
              {denials.map((d) => (

                <li
                  key={d.id}
                  className="rounded-xl border border-destructive/40 bg-destructive/5 px-3 py-2"
                >
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-destructive" />
                    <p className="min-w-0 flex-1 truncate font-mono text-xs">{d.label}</p>
                    <span className="shrink-0 text-[10px] text-muted-foreground">
                      {ago(d.at)}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {d.reason} · stage: {d.stage} · {d.source}
                  </p>
                  <SubjectLinks
                    refs={{ subjectKind: d.subjectKind, entityType: d.entityType }}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>

      {alertsOpen && (
        <DenialAlertSubscribePanel
          nodeId={node.id}
          nodeLabel={node.label}
          scope={scope}
          stages={stages}
          initialStage={stageFilter === "all" ? null : stageFilter}
          onClose={() => setAlertsOpen(false)}
        />
      )}
    </div>
  );
}
