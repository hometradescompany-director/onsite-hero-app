import { createFileRoute, notFound } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Activity, Building2, Wrench, Users, Boxes, StickyNote, Paperclip, Link2 } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { getProperty, getPropertyTimeline, upsertPropertyComponent } from "@/modules/properties/lib/properties.functions";
import { PropertyAssetsTab } from "@/modules/properties/components/PropertyAssetsTab";
import { NotesPanel, AttachmentsPanel, RelationshipsPanel } from "@/modules/entity-core";
import {
  PROPERTY_COMPONENT_KINDS, formatPropertyAddress,
  type PropertyRow, type PropertyTimelineEntry,
  type PropertyComponentKind, type PropertyComponentCondition,
} from "@/modules/properties/types";
import { toast } from "sonner";


export const Route = createFileRoute("/_app/more/properties/$id")({
  component: PropertyDetail,
  notFoundComponent: () => <div className="p-6 text-center text-muted-foreground">Property not found.</div>,
});

const CONDITIONS: PropertyComponentCondition[] = ["unknown", "excellent", "good", "fair", "poor", "critical"];

function PropertyDetail() {
  const { id } = Route.useParams();
  const [property, setProperty] = useState<PropertyRow | null>(null);
  const [customers, setCustomers] = useState<any[]>([]);
  const [components, setComponents] = useState<any[]>([]);
  const [timeline, setTimeline] = useState<PropertyTimelineEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const [d, t] = await Promise.all([
        getProperty({ data: { id } }),
        getPropertyTimeline({ data: { property_id: id } }),
      ]);
      setProperty(d.property);
      setCustomers(d.customers);
      setComponents(d.components);
      setTimeline(t);
    } catch (e: any) {
      if (e.message?.includes("not found")) throw notFound();
      toast.error(e.message);
    } finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, [id]);

  const componentMap = new Map(components.map((c) => [c.component, c]));

  const setCondition = async (component: PropertyComponentKind, condition: PropertyComponentCondition) => {
    try {
      await upsertPropertyComponent({ data: { property_id: id, component, condition } });
      toast.success(`${component} updated`);
      void load();
    } catch (e: any) { toast.error(e.message); }
  };

  if (loading) return <div className="p-6 text-center text-muted-foreground">Loading…</div>;
  if (!property) throw notFound();

  return (
    <div>
      <PageHeader title={property.address_line1} subtitle={formatPropertyAddress(property)} back="/more/properties" />
      <div className="px-4 pt-4">
        <Tabs defaultValue="timeline">
          <TabsList className="grid grid-cols-8 w-full">
            <TabsTrigger value="timeline"><Activity className="h-4 w-4" /></TabsTrigger>
            <TabsTrigger value="assets"><Boxes className="h-4 w-4" /></TabsTrigger>
            <TabsTrigger value="notes"><StickyNote className="h-4 w-4" /></TabsTrigger>
            <TabsTrigger value="files"><Paperclip className="h-4 w-4" /></TabsTrigger>
            <TabsTrigger value="links"><Link2 className="h-4 w-4" /></TabsTrigger>
            <TabsTrigger value="health"><Wrench className="h-4 w-4" /></TabsTrigger>
            <TabsTrigger value="people"><Users className="h-4 w-4" /></TabsTrigger>
            <TabsTrigger value="info"><Building2 className="h-4 w-4" /></TabsTrigger>
          </TabsList>

          <TabsContent value="notes" className="mt-3">
            <NotesPanel entity_kind="property" entity_id={id} />
          </TabsContent>
          <TabsContent value="files" className="mt-3">
            <AttachmentsPanel entity_kind="property" entity_id={id} />
          </TabsContent>
          <TabsContent value="links" className="mt-3">
            <RelationshipsPanel
              kind="property" id={id}
              linkables={["customer", "quote", "job", "invoice", "property"]}
            />
          </TabsContent>


          <TabsContent value="timeline" className="space-y-2 mt-3">
            {timeline.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">No history yet. As quotes, jobs, invoices and documents reference this property they will appear here.</p>
            ) : timeline.map((e) => (
              <div key={e.id} className="surface rounded-xl border border-border p-3">
                <div className="flex items-start gap-2">
                  <Badge variant="outline" className="text-[10px]">{e.kind}</Badge>
                  <p className="text-xs text-muted-foreground ml-auto">{new Date(e.at).toLocaleString()}</p>
                </div>
                <p className="text-sm mt-1">{e.label}</p>
              </div>
            ))}
          </TabsContent>

          <TabsContent value="assets">
            <PropertyAssetsTab propertyId={id} />
          </TabsContent>


          <TabsContent value="health" className="space-y-2 mt-3">
            <p className="text-xs text-muted-foreground px-1">Track condition of each component. Foundations for future maintenance scoring.</p>
            {PROPERTY_COMPONENT_KINDS.map((k) => {
              const c = componentMap.get(k);
              return (
                <div key={k} className="surface rounded-xl border border-border p-3">
                  <div className="flex items-center justify-between">
                    <p className="font-medium capitalize">{k.replace("_", " ")}</p>
                    <Badge variant={c?.condition === "critical" ? "destructive" : "outline"}>
                      {c?.condition ?? "unknown"}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {CONDITIONS.map((cond) => (
                      <Button key={cond} size="sm" variant={c?.condition === cond ? "default" : "outline"}
                        className="h-7 text-xs" onClick={() => setCondition(k, cond)}>
                        {cond}
                      </Button>
                    ))}
                  </div>
                </div>
              );
            })}
          </TabsContent>

          <TabsContent value="people" className="space-y-2 mt-3">
            {customers.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">No customers linked yet.</p>
            ) : customers.map((cp) => (
              <div key={cp.id} className="surface rounded-xl border border-border p-3 flex items-center gap-3">
                <Users className="h-4 w-4 text-muted-foreground" />
                <div className="flex-1">
                  <p className="font-medium">{cp.customers?.name ?? "Customer"}</p>
                  <p className="text-xs text-muted-foreground">{cp.role} {cp.is_primary ? "· primary" : ""}</p>
                </div>
              </div>
            ))}
          </TabsContent>

          <TabsContent value="info" className="space-y-2 mt-3">
            <InfoRow label="Address" value={property.address_line1} />
            <InfoRow label="Suburb" value={property.suburb} />
            <InfoRow label="State / Postcode" value={[property.state, property.postcode].filter(Boolean).join(" ")} />
            <InfoRow label="Property type" value={property.property_type} />
            <InfoRow label="Construction year" value={property.construction_year?.toString()} />
            <InfoRow label="Storeys" value={property.storeys?.toString()} />
            <InfoRow label="Roof type" value={property.roof_type} />
            <InfoRow label="Wall type" value={property.wall_type} />
            <InfoRow label="Ownership status" value={property.ownership_status} />
            <InfoRow label="Created" value={new Date(property.created_at).toLocaleString()} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="flex items-center justify-between surface rounded-xl border border-border px-3 py-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-sm font-medium text-right">{value || "—"}</p>
    </div>
  );
}
