// Atlas Cloud Console — the human projection of the cloud integration layer.
//
// Everything here is presence, posture and cost. No credential value ever
// crosses this boundary: the server sends booleans, not secrets.
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PageHeader } from "@/components/PageHeader";
import { ConnectorCatalogPanel } from "@/components/cloud/ConnectorCatalogPanel";
import { ReadOnlyInspectorPanel } from "@/components/cloud/ReadOnlyInspectorPanel";
import { TokenCalculatorCard } from "@/components/cloud/TokenCalculatorCard";
import { OpenAiKeyCard } from "@/components/cloud/OpenAiKeyCard";
import { ProviderCredentialsCard } from "@/components/cloud/ProviderCredentialsCard";
import { GitHubDirectCard } from "@/components/cloud/GitHubDirectCard";
import { GitLabSmokeCard } from "@/components/cloud/GitLabSmokeCard";
import { HtcCard, MetricCard, SectionHeader } from "@/components/htc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  Cloud, Database, Server, HardDrive, MapPin, Activity, ShieldCheck,
  CircleDollarSign, TriangleAlert, CheckCircle2, XCircle, Loader2, KeyRound, FolderSearch, Radar,
} from "lucide-react";
import {
  getCloudOverview, setCloudIntegrationEnabled, updateCloudBudgetSettings,
  testCloudIntegration, testCloudModelCall, testCloudQuery, runCloudConnectivitySweep,
  allRequiredApis, SERVICE_BOUNDARIES, STORAGE_ZONES, BIGQUERY_ARCHITECTURE,
  guidanceQueue, overallReadiness, outstandingSecrets,
  type CloudServiceKey, type ConnectionStatus, type CloudBudgetSettings,
  type IntegrationGuidance, type SetupStepState,
} from "@/modules/cloud";

export const Route = createFileRoute("/_app/more/cloud")({
  component: CloudConsole,
  head: () => ({
    meta: [
      { title: "Cloud Console — Atlas Hub" },
      { name: "description", content: "Google Cloud integration posture for Atlas: connection health, budgets, permissions and test interfaces." },
      { property: "og:title", content: "Cloud Console — Atlas Hub" },
      { property: "og:description", content: "Connection health, cost ceilings and safe test interfaces for every Atlas cloud integration." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const ICONS: Record<string, typeof Cloud> = {
  vertex_ai: Activity,
  bigquery: Database,
  cloud_run: Server,
  cloud_storage: HardDrive,
  secret_manager: KeyRound,
  google_drive: FolderSearch,
  google_maps: MapPin,
};

const STATUS_TONE: Record<ConnectionStatus, string> = {
  healthy: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  configured: "bg-sky-500/15 text-sky-400 border-sky-500/30",
  degraded: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  failing: "bg-red-500/15 text-red-400 border-red-500/30",
  not_configured: "bg-muted text-muted-foreground border-border",
  disabled: "bg-muted text-muted-foreground border-border",
};

function money(n: number): string {
  return `A$${Number(n ?? 0).toFixed(2)}`;
}

function CloudConsole() {
  const [view, setView] = useState<"cloud" | "connectors">("cloud");
  const qc = useQueryClient();
  const fetchOverview = useServerFn(getCloudOverview);
  const toggle = useServerFn(setCloudIntegrationEnabled);
  const saveBudget = useServerFn(updateCloudBudgetSettings);
  const test = useServerFn(testCloudIntegration);
  const modelTest = useServerFn(testCloudModelCall);
  const queryTest = useServerFn(testCloudQuery);
  const sweepFn = useServerFn(runCloudConnectivitySweep);

  const { data, isLoading, error } = useQuery({
    queryKey: ["cloud-overview"],
    queryFn: () => fetchOverview({}),
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["cloud-overview"] });

  const toggleMutation = useMutation({
    mutationFn: (v: { serviceKey: CloudServiceKey; enabled: boolean }) => toggle({ data: v }),
    onSuccess: () => { toast.success("Integration updated."); invalidate(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const testMutation = useMutation({
    mutationFn: (serviceKey: CloudServiceKey) => test({ data: { serviceKey } }),
    onSuccess: (r) => {
      if (r.ok) toast.success(`${r.service_key}: ${r.detail}`);
      else toast.error(`${r.service_key}: ${r.detail}`);
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const sweepMutation = useMutation({
    mutationFn: () => sweepFn({}),
    onSuccess: (r) => {
      toast.success(`Sweep complete: ${r.summary.callable} probed, ${r.summary.blocked} blocked.`);
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) {
    return (
      <div className="p-6 flex items-center gap-3 text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Reading cloud posture…
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6">
        <HtcCard>
          <div className="flex items-start gap-3 p-4">
            <TriangleAlert className="h-5 w-5 text-amber-400 mt-0.5" />
            <div>
              <p className="font-medium">Cloud console unavailable</p>
              <p className="text-sm text-muted-foreground">
                {(error as Error)?.message ?? "Admin or owner role required."}
              </p>
            </div>
          </div>
        </HtcCard>
      </div>
    );
  }

  const viewSelector = (
    <nav className="px-4 py-2 flex flex-wrap gap-2" aria-label="Cloud console views">
      <Button variant={view === "cloud" ? "default" : "outline"} aria-pressed={view === "cloud"} onClick={() => setView("cloud")}>Cloud Console</Button>
      <Button variant={view === "connectors" ? "default" : "outline"} aria-pressed={view === "connectors"} onClick={() => setView("connectors")}>Connectors</Button>
    </nav>
  );
  if (view === "connectors") {
    return <div className="pb-24"><PageHeader title="Connectors" subtitle="Discover integration seams without conflating declarations and authority." />{viewSelector}<ConnectorCatalogPanel /></div>;
  }
  const { integrations, settings, spend } = data;
  const enabledCount = integrations.filter((i) => i.row?.enabled).length;
  const healthy = integrations.filter((i) => i.status === "healthy").length;

  return (
    <div className="pb-24">
      <PageHeader
        title="Cloud Console"
        subtitle="Google Cloud is an adapter, never a dependency. Nothing spends without a purpose, a ceiling and a recorded event."
      />
      {viewSelector}
      <div className="px-4 py-4"><Button asChild variant="outline"><Link to="/more/steward-pilot"><Activity className="h-4 w-4" />Steward pilot dashboard</Link></Button></div>
      <OpenAiKeyCard />
      <ProviderCredentialsCard />
      <GitHubDirectCard />
      <GitLabSmokeCard />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-4">
        <MetricCard label="Integrations enabled" value={`${enabledCount}/${integrations.length}`} icon={Cloud} />
        <MetricCard label="Healthy" value={`${healthy}`} icon={ShieldCheck} />
        <MetricCard label="Spent today" value={money(spend.spentTodayAud)} icon={CircleDollarSign} />
        <MetricCard label="Spent this month" value={money(spend.spentThisMonthAud)} icon={CircleDollarSign} />
      </div>

      {settings.emergency_disable && (
        <div className="px-4 mt-4">
          <HtcCard>
            <div className="flex items-center gap-3 p-4 text-amber-400">
              <TriangleAlert className="h-5 w-5" />
              <p className="text-sm">Emergency disable is on. Every billable cloud action is refused.</p>
            </div>
          </HtcCard>
        </div>
      )}

      <SetupGuide
        integrations={integrations}
        busy={testMutation.isPending || toggleMutation.isPending}
        onEnable={(serviceKey) => toggleMutation.mutate({ serviceKey, enabled: true })}
        onTest={(serviceKey) => testMutation.mutate(serviceKey)}
      />

      <SectionHeader
        className="px-4 mt-6"
        title="Connectivity sweep"
        eyebrow="Presence, cheap probes and typed blockers — no credential value is ever returned"
      />
      <div className="px-4">
        <HtcCard>
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                Probes every declared integration whose configuration is present. Anything missing stays
                fail-closed and is reported by name.
              </p>
              <Button
                size="sm"
                disabled={sweepMutation.isPending}
                onClick={() => sweepMutation.mutate()}
              >
                {sweepMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Radar className="h-4 w-4" />}
                <span className="ml-2">Run sweep</span>
              </Button>
            </div>
            {sweepMutation.data && (
              <div className="space-y-2">
                {sweepMutation.data.items.map((item) => (
                  <div key={item.serviceKey} className="rounded-lg border border-border p-3">
                    <div className="flex items-center gap-2">
                      {item.health?.ok ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <XCircle className="h-4 w-4 text-muted-foreground" />
                      )}
                      <span className="font-medium text-sm">{item.name}</span>
                      <span className="text-[11px] text-muted-foreground">
                        {item.credentialPresence} · {item.probe.replace(/_/g, " ")}
                      </span>
                    </div>
                    {item.health && (
                      <p className="text-xs text-muted-foreground mt-1">{item.health.detail}</p>
                    )}
                    {item.blockers.length > 0 && (
                      <ul className="text-xs text-amber-400 mt-1 list-disc pl-4">
                        {item.blockers.map((b) => <li key={b}>{b}</li>)}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </HtcCard>
      </div>

      <TokenCalculatorCard
        settings={settings}
        spentTodayAud={spend.spentTodayAud}
        spentThisMonthAud={spend.spentThisMonthAud}
      />





      <SectionHeader className="px-4 mt-6" title="Integrations" eyebrow="Posture, configuration presence and connection tests" />
      <div className="px-4 space-y-3">
        {integrations.map((i) => {
          const Icon = ICONS[i.definition.key] ?? Cloud;
          const missing = i.envStatus.filter((e) => e.required && !e.present);
          return (
            <HtcCard key={i.definition.key}>
              <div className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="rounded-xl bg-primary/10 p-2">
                      <Icon className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold">{i.definition.name}</h3>
                        <span className={`text-[11px] px-2 py-0.5 rounded-full border ${STATUS_TONE[i.status]}`}>
                          {i.status.replace(/_/g, " ")}
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">{i.definition.description}</p>
                    </div>
                  </div>
                  <Switch
                    checked={Boolean(i.row?.enabled)}
                    aria-label={`Enable ${i.definition.name}`}
                    onCheckedChange={(enabled) =>
                      toggleMutation.mutate({ serviceKey: i.definition.key, enabled })
                    }
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {i.envStatus.map((e) => (
                    <span
                      key={e.name}
                      className={`text-[11px] px-2 py-0.5 rounded-md border font-mono ${
                        e.present
                          ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/25"
                          : e.required
                            ? "bg-red-500/10 text-red-400 border-red-500/25"
                            : "bg-muted text-muted-foreground border-border"
                      }`}
                    >
                      {e.present ? "✓" : e.required ? "✕" : "○"} {e.name}
                    </span>
                  ))}
                </div>

                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span>Setup {Math.round(i.setupProgress * 100)}%</span>
                  <span>Budget {money(i.definition.monthlyBudgetAud)}/mo</span>
                  <span>{i.definition.authMethod.replace(/_/g, " ")}</span>
                  {i.row?.last_test_at && <span>tested {new Date(i.row.last_test_at).toLocaleString()}</span>}
                </div>

                {i.row?.last_error && (
                  <p className="text-xs text-red-400 font-mono">{i.row.last_error}</p>
                )}

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={testMutation.isPending}
                    onClick={() => testMutation.mutate(i.definition.key)}
                  >
                    {testMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Activity className="h-3.5 w-3.5" />}
                    Test connection
                  </Button>
                  {missing.length > 0 && (
                    <span className="text-xs text-amber-400">Missing: {missing.map((m) => m.name).join(", ")}</span>
                  )}
                </div>

                <details className="text-xs">
                  <summary className="cursor-pointer text-muted-foreground">Manual console steps ({i.definition.manualConsoleSteps.length})</summary>
                  <ol className="mt-2 space-y-1 list-decimal list-inside text-muted-foreground">
                    {i.definition.manualConsoleSteps.map((s) => <li key={s}>{s}</li>)}
                  </ol>
                  {i.definition.iamRoles.length > 0 && (
                    <div className="mt-2">
                      <p className="text-muted-foreground">Least-privilege roles:</p>
                      <ul className="list-disc list-inside text-muted-foreground">
                        {i.definition.iamRoles.map((r) => (
                          <li key={r.role}><span className="font-mono">{r.role}</span> — {r.purpose}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </details>
              </div>
            </HtcCard>
          );
        })}
      </div>

      <BudgetPanel
        settings={settings}
        onSave={async (patch) => {
          try {
            await saveBudget({ data: patch });
            toast.success("Budget settings saved.");
            invalidate();
          } catch (e) {
            toast.error((e as Error).message);
          }
        }}
      />

      <TestInterfaces
        onModel={(prompt) => modelTest({ data: { model: "gemini-2.5-flash", prompt } })}
        onQuery={(sql) => queryTest({ data: { sql } })}
      />

      <ReadOnlyInspectorPanel />

      <SectionHeader className="px-4 mt-6" title="Required Google Cloud APIs" eyebrow="Enable these in the Google Cloud Console" />
      <div className="px-4">
        <HtcCard>
          <ul className="p-4 space-y-1.5 text-sm">
            {allRequiredApis().map((a) => (
              <li key={a.service} className="flex items-baseline justify-between gap-3">
                <span className="font-mono text-xs">{a.service}</span>
                <span className="text-muted-foreground text-xs">{a.usedBy.join(", ")}</span>
              </li>
            ))}
          </ul>
        </HtcCard>
      </div>

      <SectionHeader className="px-4 mt-6" title="Prepared service boundaries" eyebrow="Cloud Run targets — prepared, not deployed" />
      <div className="px-4 grid md:grid-cols-2 gap-3">
        {SERVICE_BOUNDARIES.map((b) => (
          <HtcCard key={b.key}>
            <div className="p-4">
              <div className="flex items-center justify-between">
                <h4 className="font-medium text-sm">{b.name}</h4>
                <span className="text-[11px] px-2 py-0.5 rounded-full border bg-muted text-muted-foreground border-border">
                  {b.state}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">{b.purpose}</p>
              <p className="text-[11px] text-muted-foreground mt-2 font-mono">
                min {b.minInstances} · max {b.maxInstances} · {b.cpu} vCPU / {b.memory} · authenticated only
              </p>
            </div>
          </HtcCard>
        ))}
      </div>

      <SectionHeader className="px-4 mt-6" title="Data architecture" eyebrow="Declared, not created" />
      <div className="px-4 grid md:grid-cols-2 gap-3">
        <HtcCard>
          <div className="p-4">
            <h4 className="font-medium text-sm mb-2">BigQuery datasets</h4>
            <ul className="space-y-1 text-xs text-muted-foreground">
              {BIGQUERY_ARCHITECTURE.map((d) => (
                <li key={d.dataset}>
                  <span className="font-mono text-foreground">{d.dataset}</span> — {d.tables.length} table(s)
                </li>
              ))}
            </ul>
          </div>
        </HtcCard>
        <HtcCard>
          <div className="p-4">
            <h4 className="font-medium text-sm mb-2">Storage zones</h4>
            <ul className="space-y-1 text-xs text-muted-foreground">
              {STORAGE_ZONES.map((z) => (
                <li key={z.zone}>
                  <span className="font-mono text-foreground">{z.zone}/</span> — {z.retentionDays ? `${z.retentionDays}d retention` : "retained until deleted"}
                </li>
              ))}
            </ul>
          </div>
        </HtcCard>
      </div>
    </div>
  );
}

function BudgetPanel({
  settings,
  onSave,
}: {
  settings: CloudBudgetSettings;
  onSave: (patch: Record<string, unknown>) => Promise<void>;
}) {
  const [daily, setDaily] = useState(String(settings.daily_budget_aud));
  const [monthly, setMonthly] = useState(String(settings.monthly_budget_aud));
  const [ceiling, setCeiling] = useState(String(settings.vertex_per_request_ceiling_aud));
  const [threshold, setThreshold] = useState(String(settings.human_approval_threshold_aud));
  const [credit, setCredit] = useState(String(settings.promotional_credit_aud));
  const [saving, setSaving] = useState(false);

  return (
    <>
      <SectionHeader className="px-4 mt-6" title="Cost governance" eyebrow="Conservative by default. Atlas refuses before it spends." />
      <div className="px-4">
        <HtcCard>
          <div className="p-4 space-y-3">
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              <Field label="Promotional credit (A$)" value={credit} onChange={setCredit} />
              <Field label="Daily budget (A$)" value={daily} onChange={setDaily} />
              <Field label="Monthly budget (A$)" value={monthly} onChange={setMonthly} />
              <Field label="Vertex per-request ceiling (A$)" value={ceiling} onChange={setCeiling} />
              <Field label="Human approval above (A$)" value={threshold} onChange={setThreshold} />
            </div>
            <div className="flex items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-sm">
                <Switch
                  checked={settings.emergency_disable}
                  aria-label="Emergency disable all cloud spending"
                  onCheckedChange={(v) => onSave({ emergency_disable: v })}
                />
                Emergency disable — refuse every billable cloud action
              </label>
              <Button
                size="sm"
                disabled={saving}
                onClick={async () => {
                  const values = [credit, daily, monthly, ceiling, threshold].map(Number);
                  if (values.some((v) => !Number.isFinite(v) || v < 0)) {
                    toast.error("Every budget value must be a non-negative number.");
                    return;
                  }
                  if (Number(daily) > Number(monthly)) {
                    toast.error("Daily budget cannot exceed the monthly budget.");
                    return;
                  }
                  setSaving(true);
                  await onSave({
                    promotional_credit_aud: Number(credit),
                    daily_budget_aud: Number(daily),
                    monthly_budget_aud: Number(monthly),
                    vertex_per_request_ceiling_aud: Number(ceiling),
                    human_approval_threshold_aud: Number(threshold),
                  });
                  setSaving(false);
                }}
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Save budgets
              </Button>
            </div>
          </div>
        </HtcCard>
      </div>
    </>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="text-xs text-muted-foreground">{label}</span>
      <Input
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1"
        aria-label={label}
      />
    </label>
  );
}

function TestInterfaces({
  onModel,
  onQuery,
}: {
  onModel: (prompt: string) => Promise<{ text: string; estimatedCostAud: number; latencyMs: number; outputTokens: number }>;
  onQuery: (sql: string) => Promise<{ bytesProcessed: number; estimatedCostAud: number; dryRun: boolean }>;
}) {
  const [prompt, setPrompt] = useState("Reply with the single word: reachable.");
  const [sql, setSql] = useState("SELECT 1 AS ok");
  const [modelResult, setModelResult] = useState<string | null>(null);
  const [queryResult, setQueryResult] = useState<string | null>(null);
  const [busy, setBusy] = useState<"model" | "query" | null>(null);

  return (
    <>
      <SectionHeader className="px-4 mt-6" title="Test interfaces" eyebrow="Smallest safe call per service. Every attempt is recorded." />
      <div className="px-4 grid md:grid-cols-2 gap-3">
        <HtcCard>
          <div className="p-4 space-y-2">
            <h4 className="font-medium text-sm">Vertex AI probe</h4>
            <Textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={3} aria-label="Test prompt" />
            <Button
              size="sm"
              disabled={busy !== null}
              onClick={async () => {
                setBusy("model");
                try {
                  const r = await onModel(prompt);
                  setModelResult(`${r.text}\n\n${r.outputTokens} output tokens · ${r.latencyMs}ms · ${money(r.estimatedCostAud)}`);
                } catch (e) {
                  setModelResult(`Refused: ${(e as Error).message}`);
                } finally {
                  setBusy(null);
                }
              }}
            >
              {busy === "model" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
              Run probe
            </Button>
            {modelResult && <pre className="text-xs whitespace-pre-wrap text-muted-foreground">{modelResult}</pre>}
          </div>
        </HtcCard>

        <HtcCard>
          <div className="p-4 space-y-2">
            <h4 className="font-medium text-sm">BigQuery dry run</h4>
            <Textarea value={sql} onChange={(e) => setSql(e.target.value)} rows={3} aria-label="Test SQL" />
            <Button
              size="sm"
              variant="outline"
              disabled={busy !== null}
              onClick={async () => {
                setBusy("query");
                try {
                  const r = await onQuery(sql);
                  setQueryResult(`dry run · ${r.bytesProcessed} bytes would be scanned · ${money(r.estimatedCostAud)}`);
                } catch (e) {
                  setQueryResult(`Refused: ${(e as Error).message}`);
                } finally {
                  setBusy(null);
                }
              }}
            >
              {busy === "query" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <XCircle className="h-3.5 w-3.5" />}
              Estimate only
            </Button>
            {queryResult && <pre className="text-xs whitespace-pre-wrap text-muted-foreground">{queryResult}</pre>}
          </div>
        </HtcCard>
      </div>
    </>
  );
}

const STEP_TONE: Record<SetupStepState, string> = {
  done: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  current: "bg-sky-500/15 text-sky-400 border-sky-500/30",
  blocked: "bg-red-500/15 text-red-400 border-red-500/30",
  pending: "bg-muted text-muted-foreground border-border",
};

const ACTION_TONE = {
  critical: "border-red-500/30 text-red-400",
  action: "border-sky-500/30 text-sky-400",
  info: "border-amber-500/30 text-amber-400",
  ok: "border-emerald-500/30 text-emerald-400",
} as const;

/**
 * Guided setup. One ordered path per integration, one explicit next action,
 * and credential presence stated without ever touching a value.
 */
function SetupGuide({
  integrations,
  busy,
  onEnable,
  onTest,
}: {
  integrations: Parameters<typeof guidanceQueue>[0];
  busy: boolean;
  onEnable: (serviceKey: CloudServiceKey) => void;
  onTest: (serviceKey: CloudServiceKey) => void;
}) {
  const queue = guidanceQueue(integrations);
  const readiness = overallReadiness(integrations);
  const secrets = outstandingSecrets(integrations);

  return (
    <>
      <SectionHeader
        className="px-4 mt-6"
        title="Setup guide"
        eyebrow={`${readiness.ready}/${readiness.total} integrations proven · ${Math.round(readiness.percent * 100)}% complete`}
      />

      <div className="px-4">
        <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden" role="progressbar" aria-valuenow={Math.round(readiness.percent * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Overall cloud setup progress">
          <div className="h-full bg-primary transition-all" style={{ width: `${readiness.percent * 100}%` }} />
        </div>
      </div>

      {secrets.length > 0 && (
        <div className="px-4 mt-3">
          <HtcCard>
            <div className="p-4">
              <p className="text-sm font-medium">Secrets Atlas is waiting for</p>
              <p className="text-xs text-muted-foreground mt-1">
                Save each of these as an Atlas secret. Presence is detected automatically — values are never displayed here.
              </p>
              <ul className="mt-2 space-y-1">
                {secrets.map((s) => (
                  <li key={s.name} className="flex items-baseline justify-between gap-3 text-xs">
                    <span className="font-mono text-amber-400">{s.name}</span>
                    <span className="text-muted-foreground">{s.neededBy.join(", ")}</span>
                  </li>
                ))}
              </ul>
            </div>
          </HtcCard>
        </div>
      )}

      <div className="px-4 mt-3 space-y-3">
        {queue.map((g) => (
          <GuidanceCard
            key={g.key}
            guidance={g}
            busy={busy}
            onEnable={() => onEnable(g.key)}
            onTest={() => onTest(g.key)}
          />
        ))}
      </div>
    </>
  );
}

function GuidanceCard({
  guidance,
  busy,
  onEnable,
  onTest,
}: {
  guidance: IntegrationGuidance;
  busy: boolean;
  onEnable: () => void;
  onTest: () => void;
}) {
  const Icon = ICONS[guidance.key] ?? Cloud;
  const { nextAction } = guidance;

  return (
    <HtcCard>
      <div className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-primary/10 p-2">
              <Icon className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h3 className="font-semibold text-sm">{guidance.name}</h3>
              <p className={`text-xs mt-0.5 ${ACTION_TONE[nextAction.severity].split(" ")[1]}`}>
                {nextAction.label}
              </p>
              <p className="text-xs text-muted-foreground mt-1">{nextAction.detail}</p>
            </div>
          </div>
          <span className={`text-[11px] px-2 py-0.5 rounded-full border shrink-0 ${ACTION_TONE[nextAction.severity]}`}>
            {Math.round(guidance.percent * 100)}%
          </span>
        </div>

        <ol className="space-y-1.5">
          {guidance.steps.map((s, index) => (
            <li key={s.id} className="flex items-start gap-2 text-xs">
              <span className={`mt-0.5 shrink-0 rounded-md border px-1.5 py-0.5 font-mono ${STEP_TONE[s.state]}`}>
                {s.state === "done" ? "✓" : s.state === "blocked" ? "!" : index + 1}
              </span>
              <span>
                <span className={s.state === "done" ? "text-muted-foreground line-through" : "text-foreground"}>
                  {s.label}
                </span>
                {s.manual && <span className="ml-1 text-[10px] text-muted-foreground">(manual)</span>}
                <span className="block text-muted-foreground">{s.detail}</span>
              </span>
            </li>
          ))}
        </ol>

        {(nextAction.kind === "enable_integration" ||
          nextAction.kind === "run_test" ||
          nextAction.kind === "fix_failure") && (
          <div className="flex items-center gap-2">
            {nextAction.kind === "enable_integration" ? (
              <Button size="sm" disabled={busy} onClick={onEnable}>
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                Switch on
              </Button>
            ) : (
              <Button size="sm" variant="outline" disabled={busy} onClick={onTest}>
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Activity className="h-3.5 w-3.5" />}
                {nextAction.kind === "fix_failure" ? "Retry test" : "Run test"}
              </Button>
            )}
          </div>
        )}
      </div>
    </HtcCard>
  );
}
