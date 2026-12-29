// Property — Digital Twin.
// Built on universal HTC primitives (HtcCard, MetricCard, SectionHeader,
// LivePulse). Same data + server functions as before — this is a
// visual/experiential redesign only. Every entity page in HTC Hub should
// aspire to this register: hero identity band + vital signs + tabbed
// depth (timeline, assets, health, people, notes, files, links, info).
import { pageHead } from "@/lib/site";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  Activity, Building2, Wrench, Users, Boxes, StickyNote, Paperclip, Link2,
  MapPin, ArrowLeft, ShieldCheck, ShieldAlert, Layers, Calendar,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { HtcCard, MetricCard, SectionHeader, LivePulse } from "@/components/htc";
import {
  getProperty, getPropertyTimeline, upsertPropertyComponent,
} from "@/modules/properties/lib/properties.functions";
import { listPropertyAssets } from "@/modules/properties/lib/assets.functions";
import { PropertyAssetsTab } from "@/modules/properties/components/PropertyAssetsTab";
import { NotesPanel, AttachmentsPanel, RelationshipsPanel } from "@/modules/entity-core";
import {
  PROPERTY_COMPONENT_KINDS, formatPropertyAddress,
  type PropertyRow, type PropertyTimelineEntry,
  type PropertyComponentKind, type PropertyComponentCondition,
} from "@/modules/properties/types";
import { toast } from "sonner";
import { StreetViewGenerateButton } from "@/modules/customer-portal/components/StreetViewGenerateButton";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/more/properties/$id")({
  head: () => pageHead("Property record", "One property's history, condition, documents and maintenance timeline."),
  component: PropertyDigitalTwin,
  notFoundComponent: () => <div className="p-6 text-center text-muted-foreground">Property not found.</div>,
});

const CONDITIONS: PropertyComponentCondition[] = ["unknown", "excellent", "good", "fair", "poor", "critical"];

const CONDITION_SCORE: Record<string, number> = {
  excellent: 100, good: 82, fair: 60, poor: 35, critical: 10, unknown: 55,
};

const CONDITION_TONE: Record<string, string> = {
  excellent: "text-success bg-success/10 border-success/20",
  good: "text-success bg-success/10 border-success/20",
  fair: "text-warning bg-warning/10 border-warning/20",
  poor: "text-warning bg-warning/10 border-warning/20",
  critical: "text-destructive bg-destructive/10 border-destructive/20",
  unknown: "text-muted-foreground bg-muted/40 border-border",
};

function PropertyDigitalTwin() {
  const { id } = Route.useParams();
  const [property, setProperty] = useState<PropertyRow | null>(null);
  const [customers, setCustomers] = useState<any[]>([]);
  const [components, setComponents] = useState<any[]>([]);
  const [timeline, setTimeline] = useState<PropertyTimelineEntry[]>([]);
  const [assetCount, setAssetCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const [d, t, a] = await Promise.all([
        getProperty({ data: { id } }),
        getPropertyTimeline({ data: { property_id: id } }),
        listPropertyAssets({ data: { property_id: id } }),
      ]);
      setProperty(d.property);
      setCustomers(d.customers);
      setComponents(d.components);
      setTimeline(t);
      setAssetCount(a.length);
    } catch (e: any) {
      if (e.message?.includes("not found")) throw notFound();
      toast.error(e.message);
    } finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, [id]);

  const componentMap = useMemo(() => new Map(components.map((c) => [c.component, c])), [components]);

  // Digital Twin vital signs
  const health = useMemo(() => {
    const scored = components.filter((c) => c.condition && c.condition !== "unknown");
    if (scored.length === 0) return { score: null as number | null, critical: 0, needsAttention: 0 };
    const total = scored.reduce((sum, c) => sum + (CONDITION_SCORE[c.condition] ?? 55), 0);
    const critical = components.filter((c) => c.condition === "critical").length;
    const needsAttention = components.filter((c) => c.condition === "poor" || c.condition === "critical").length;
    return { score: Math.round(total / scored.length), critical, needsAttention };
  }, [components]);

  const lastActivity = timeline[0]?.at ?? null;

  const setCondition = async (component: PropertyComponentKind, condition: PropertyComponentCondition) => {
    try {
      await upsertPropertyComponent({ data: { property_id: id, component, condition } });
      toast.success(`${component} updated`);
      void load();
    } catch (e: any) { toast.error(e.message); }
  };

  if (loading) {
    return (
      <div className="p-6 space-y-3 animate-pulse">
        <div className="h-32 rounded-3xl shimmer" />
        <div className="grid grid-cols-2 gap-2.5">
          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-24 rounded-2xl shimmer" />)}
        </div>
      </div>
    );
  }
  if (!property) throw notFound();

  const primaryOwner = customers.find((c) => c.is_primary && c.role === "owner") ?? customers[0];

  return (
    <div className="animate-rise pb-10">
      {/* ─── Identity band ─────────────────────────────────────────── */}
      <header className="safe-top sticky top-0 z-30 bg-background/85 backdrop-blur-xl border-b border-border">
        <div className="px-4 pt-3 pb-3 flex items-center gap-3">
          <Link to="/more/properties" className="grid place-items-center h-9 w-9 -ml-1.5 rounded-full hover:bg-accent text-muted-foreground" aria-label="Back">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="flex-1 min-w-0">
            <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground/80 font-medium">Digital Twin</p>
            <h1 className="text-[18px] font-semibold leading-tight truncate">{property.address_line1}</h1>
          </div>
          <LivePulse />
        </div>
      </header>

      <div className="px-4 pt-4 space-y-5">
        {/* Hero card — the property as a living object */}
        <HtcCard variant="elevated" className="p-5 relative overflow-hidden">
          <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full gradient-primary opacity-15 blur-3xl" />
          <div className="relative flex items-start gap-4">
            <div className="grid place-items-center h-14 w-14 rounded-2xl gradient-primary text-primary-foreground shadow-glow shrink-0">
              <Building2 className="h-6 w-6" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground font-medium">
                {property.property_type ?? "Residential"}
                {property.construction_year ? ` · ${property.construction_year}` : ""}
                {property.storeys ? ` · ${property.storeys} storey` : ""}
              </p>
              <p className="text-[20px] font-bold leading-tight tracking-tight mt-1 truncate">{property.address_line1}</p>
              <p className="text-[12px] text-muted-foreground mt-1 flex items-center gap-1.5">
                <MapPin className="h-3 w-3 shrink-0" />
                <span className="truncate">{formatPropertyAddress(property) || "Address on file"}</span>
              </p>
              {primaryOwner?.customers && (
                <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-border bg-background/40 px-2.5 py-1">
                  <Users className="h-3 w-3 text-muted-foreground" />
                  <span className="text-[11px] font-medium">{primaryOwner.customers.name}</span>
                  <span className="text-[10px] text-muted-foreground uppercase tracking-wider">{primaryOwner.role}</span>
                </div>
              )}
              <div className="mt-3">
                <StreetViewGenerateButton propertyId={property.id} />
              </div>
            </div>
          </div>
        </HtcCard>

        {/* Vital signs */}
        <section className="grid grid-cols-2 gap-2.5">
          <MetricCard
            label="Health"
            value={health.score ?? 0}
            format={(n) => health.score == null ? "—" : `${Math.round(n)}`}
            hint={health.score == null ? "no components rated" : health.needsAttention > 0 ? `${health.needsAttention} need attention` : "all systems nominal"}
            icon={health.critical > 0 ? ShieldAlert : ShieldCheck}
            tone={health.critical > 0 ? "warning" : health.score && health.score >= 75 ? "success" : "info"}
          />
          <MetricCard
            label="Assets"
            value={assetCount}
            hint="tracked at property"
            icon={Boxes}
            tone="primary"
          />
          <MetricCard
            label="Timeline"
            value={timeline.length}
            hint="lifetime events"
            icon={Activity}
            tone="info"
            live={timeline.length > 0}
          />
          <MetricCard
            label="People"
            value={customers.length}
            hint={customers.length === 1 ? "linked" : "linked contacts"}
            icon={Users}
            tone="muted"
          />
        </section>

        {/* Critical alerts — only when something is actually critical */}
        {health.critical > 0 && (
          <HtcCard variant="quiet" className="p-3.5 border-destructive/40 bg-destructive/5">
            <div className="flex items-center gap-3">
              <span className="grid place-items-center h-9 w-9 rounded-xl bg-destructive/15 text-destructive shrink-0">
                <ShieldAlert className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold">Critical condition detected</p>
                <p className="text-[11px] text-muted-foreground">
                  {health.critical} component{health.critical === 1 ? "" : "s"} in critical state — see Health tab.
                </p>
              </div>
            </div>
          </HtcCard>
        )}

        {/* ─── Depth: tabs ─────────────────────────────────────────── */}
        <Tabs defaultValue="timeline">
          <TabsList className="grid grid-cols-8 w-full glass rounded-xl p-1 h-10">
            <TabsTrigger value="timeline" className="rounded-lg"><Activity className="h-4 w-4" /></TabsTrigger>
            <TabsTrigger value="assets" className="rounded-lg"><Boxes className="h-4 w-4" /></TabsTrigger>
            <TabsTrigger value="health" className="rounded-lg"><Wrench className="h-4 w-4" /></TabsTrigger>
            <TabsTrigger value="people" className="rounded-lg"><Users className="h-4 w-4" /></TabsTrigger>
            <TabsTrigger value="notes" className="rounded-lg"><StickyNote className="h-4 w-4" /></TabsTrigger>
            <TabsTrigger value="files" className="rounded-lg"><Paperclip className="h-4 w-4" /></TabsTrigger>
            <TabsTrigger value="links" className="rounded-lg"><Link2 className="h-4 w-4" /></TabsTrigger>
            <TabsTrigger value="info" className="rounded-lg"><Layers className="h-4 w-4" /></TabsTrigger>
          </TabsList>

          {/* Timeline — the property's living memory */}
          <TabsContent value="timeline" className="mt-4">
            <SectionHeader
              eyebrow="Memory"
              title="Property timeline"
              live={timeline.length > 0}
              right={lastActivity ? (
                <span className="text-[10px] text-muted-foreground num">
                  last · {new Date(lastActivity).toLocaleDateString()}
                </span>
              ) : undefined}
            />
            {timeline.length === 0 ? (
              <HtcCard variant="quiet" className="border-dashed p-6 text-center">
                <p className="text-sm text-muted-foreground">No history yet.</p>
                <p className="text-xs text-muted-foreground mt-1">As quotes, jobs, invoices and documents reference this property they will appear here automatically.</p>
              </HtcCard>
            ) : (
              <div className="relative pl-4">
                <div className="absolute left-[7px] top-1 bottom-1 w-px bg-border" />
                <ul className="space-y-2.5">
                  {timeline.slice(0, 40).map((e) => (
                    <li key={e.id} className="relative animate-rise">
                      <span className={cn(
                        "absolute -left-[13px] top-3 h-2 w-2 rounded-full ring-2 ring-background",
                        e.pillar === "operations" ? "bg-primary" :
                        e.pillar === "communications" ? "bg-success" :
                        e.pillar === "intelligence" ? "bg-info" : "bg-muted-foreground",
                      )} />
                      <HtcCard variant="quiet" className="p-3">
                        <div className="flex items-start justify-between gap-2">
                          <Badge variant="outline" className="text-[10px] font-mono">{e.kind}</Badge>
                          <p className="text-[10px] text-muted-foreground num shrink-0">
                            {new Date(e.at).toLocaleDateString()} · {new Date(e.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </p>
                        </div>
                        <p className="text-[13px] mt-1.5 leading-snug">{e.label}</p>
                      </HtcCard>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </TabsContent>

          <TabsContent value="assets" className="mt-4">
            <SectionHeader eyebrow="Registry" title="Physical assets" />
            <PropertyAssetsTab propertyId={id} />
          </TabsContent>

          {/* Health — condition matrix */}
          <TabsContent value="health" className="mt-4 space-y-3">
            <SectionHeader eyebrow="Diagnostics" title="Component health" />
            <div className="grid grid-cols-1 gap-2">
              {PROPERTY_COMPONENT_KINDS.map((k) => {
                const c = componentMap.get(k);
                const cond = c?.condition ?? "unknown";
                return (
                  <HtcCard key={k} variant="quiet" className="p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={cn("h-2 w-2 rounded-full shrink-0", CONDITION_TONE[cond].split(" ")[0].replace("text-", "bg-"))} />
                        <p className="text-[13px] font-semibold capitalize truncate">{k.replace("_", " ")}</p>
                      </div>
                      <span className={cn("text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-md border", CONDITION_TONE[cond])}>
                        {cond}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1 mt-2.5">
                      {CONDITIONS.map((val) => (
                        <Button
                          key={val}
                          size="sm"
                          variant={cond === val ? "default" : "outline"}
                          className="h-6 text-[10px] px-2 capitalize"
                          onClick={() => setCondition(k, val)}
                        >
                          {val}
                        </Button>
                      ))}
                    </div>
                  </HtcCard>
                );
              })}
            </div>
          </TabsContent>

          {/* People */}
          <TabsContent value="people" className="mt-4 space-y-2">
            <SectionHeader eyebrow="Relationships" title="Linked contacts" />
            {customers.length === 0 ? (
              <HtcCard variant="quiet" className="border-dashed p-6 text-center">
                <p className="text-sm text-muted-foreground">No customers linked yet.</p>
              </HtcCard>
            ) : customers.map((cp) => (
              <HtcCard key={cp.id} variant="quiet" className="p-3.5 flex items-center gap-3" interactive>
                <div className="grid place-items-center h-10 w-10 rounded-xl bg-primary/10 text-primary shrink-0">
                  <Users className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[14px] font-semibold truncate">{cp.customers?.name ?? "Customer"}</p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {cp.role}{cp.is_primary ? " · primary" : ""}
                    {cp.customers?.phone ? ` · ${cp.customers.phone}` : ""}
                  </p>
                </div>
                {cp.is_primary && <Badge className="text-[10px]">Primary</Badge>}
              </HtcCard>
            ))}
          </TabsContent>

          <TabsContent value="notes" className="mt-4">
            <SectionHeader eyebrow="Knowledge" title="Notes" />
            <NotesPanel entity_kind="property" entity_id={id} />
          </TabsContent>

          <TabsContent value="files" className="mt-4">
            <SectionHeader eyebrow="Documents" title="Attachments" />
            <AttachmentsPanel entity_kind="property" entity_id={id} />
          </TabsContent>

          <TabsContent value="links" className="mt-4">
            <SectionHeader eyebrow="Graph" title="Relationships" />
            <RelationshipsPanel
              kind="property" id={id}
              linkables={["customer", "quote", "job", "invoice", "property"]}
            />
          </TabsContent>

          <TabsContent value="info" className="mt-4 space-y-2">
            <SectionHeader eyebrow="Metadata" title="Property record" />
            <InfoRow label="Address" value={property.address_line1} />
            <InfoRow label="Suburb" value={property.suburb} />
            <InfoRow label="State / Postcode" value={[property.state, property.postcode].filter(Boolean).join(" ")} />
            <InfoRow label="Property type" value={property.property_type} />
            <InfoRow label="Construction year" value={property.construction_year?.toString()} />
            <InfoRow label="Storeys" value={property.storeys?.toString()} />
            <InfoRow label="Roof type" value={property.roof_type} />
            <InfoRow label="Wall type" value={property.wall_type} />
            <InfoRow label="Ownership status" value={property.ownership_status} />
            <InfoRow label="Created" value={new Date(property.created_at).toLocaleString()} icon={Calendar} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

function InfoRow({ label, value, icon: Icon }: { label: string; value: string | null | undefined; icon?: React.ComponentType<{ className?: string }> }) {
  return (
    <HtcCard variant="quiet" className="px-3.5 py-2.5 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2 min-w-0">
        {Icon && <Icon className="h-3.5 w-3.5 text-muted-foreground shrink-0" />}
        <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">{label}</p>
      </div>
      <p className="text-[13px] font-medium text-right truncate">{value || "—"}</p>
    </HtcCard>
  );
}
