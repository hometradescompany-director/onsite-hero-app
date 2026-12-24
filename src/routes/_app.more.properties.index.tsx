// Properties Index — Property OS front door. Premium visual + virtualized
// so it stays smooth as the portfolio scales into thousands of sites.

import { pageHead } from "@/lib/site";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Building2, Plus, MapPin } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { FloatingAddButton } from "@/components/FloatingAddButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { listProperties, createProperty } from "@/modules/properties/lib/properties.functions";
import { formatPropertyAddress, type PropertyRow } from "@/modules/properties/types";
import { toast } from "sonner";
import { MetricCard, ModuleCard, SearchBar, StickyActionBar } from "@/components/htc-ui";
import { VirtualCardList } from "@/components/virtual";

export const Route = createFileRoute("/_app/more/properties/")({
  head: () => pageHead("Properties", "Search and open the property records held in Atlas."), component: PropertiesIndex });

function PropertiesIndex() {
  const [items, setItems] = useState<PropertyRow[] | null>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ address_line1: "", suburb: "", state: "", postcode: "" });
  const nav = useNavigate();

  const load = () => listProperties().then(setItems).catch((e) => toast.error(e.message));
  useEffect(() => { void load(); }, []);

  const filtered = useMemo(() => {
    const rows = items ?? [];
    if (!q.trim()) return rows;
    const s = q.toLowerCase();
    return rows.filter((p) =>
      [p.address_line1, p.suburb, p.state, p.postcode].some((v) => v?.toLowerCase().includes(s)),
    );
  }, [items, q]);

  const stats = useMemo(() => {
    const rows = items ?? [];
    const suburbs = new Set(rows.map((r) => r.suburb).filter(Boolean)).size;
    return { total: rows.length, suburbs, visible: filtered.length };
  }, [items, filtered.length]);

  const onCreate = async () => {
    if (!form.address_line1.trim()) { toast.error("Address required"); return; }
    try {
      const row = await createProperty({ data: form });
      toast.success("Property created");
      setOpen(false);
      setForm({ address_line1: "", suburb: "", state: "", postcode: "" });
      nav({ to: "/more/properties/$id", params: { id: row.id } });
    } catch (e: any) { toast.error(e.message); }
  };

  return (
    <div className="pb-16">
      <PageHeader title="Properties" subtitle="Sites · timelines · health · long-term memory" back="/more" />
      <div className="px-4 pt-4 space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <MetricCard label="Sites" value={stats.total} icon={<Building2 className="h-4 w-4" />} tone="info" />
          <MetricCard label="Suburbs" value={stats.suburbs} icon={<MapPin className="h-4 w-4" />} tone="default" />
          <MetricCard label="Visible" value={stats.visible} tone="default" />
        </div>

        <StickyActionBar>
          <SearchBar value={q} onChange={setQ} placeholder="Search address, suburb, postcode…" />
        </StickyActionBar>

        <VirtualCardList<PropertyRow>
          items={filtered}
          getKey={(p) => p.id}
          estimateSize={92}
          height="60vh"
          loading={items === null}
          emptyTitle="No properties yet"
          emptyDescription="Add your first property to start building its timeline."
          emptyAction={<Button size="sm" onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-1" /> Add property</Button>}
          renderItem={(p) => (
            <ModuleCard
              title={p.address_line1}
              subtitle={formatPropertyAddress(p)}
              onClick={() => nav({ to: "/more/properties/$id", params: { id: p.id } })}
              meta={
                <div className="grid place-items-center h-10 w-10 rounded-xl gradient-primary text-primary-foreground shrink-0">
                  <Building2 className="h-5 w-5" />
                </div>
              }
            />
          )}
        />
      </div>

      <FloatingAddButton onClick={() => setOpen(true)} label="Add property" />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>New property</DialogTitle></DialogHeader>
          <div className="space-y-2">
            <Input placeholder="Street address *" value={form.address_line1}
              onChange={(e) => setForm({ ...form, address_line1: e.target.value })} />
            <div className="grid grid-cols-3 gap-2">
              <Input placeholder="Suburb" value={form.suburb} onChange={(e) => setForm({ ...form, suburb: e.target.value })} />
              <Input placeholder="State" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
              <Input placeholder="Postcode" value={form.postcode} onChange={(e) => setForm({ ...form, postcode: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={onCreate}>Create</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
