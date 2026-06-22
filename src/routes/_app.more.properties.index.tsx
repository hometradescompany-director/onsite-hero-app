import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Building2, Plus } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { FloatingAddButton } from "@/components/FloatingAddButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { listProperties, createProperty } from "@/modules/properties/lib/properties.functions";
import { formatPropertyAddress, type PropertyRow } from "@/modules/properties/types";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/more/properties/")({ component: PropertiesIndex });

function PropertiesIndex() {
  const [items, setItems] = useState<PropertyRow[] | null>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ address_line1: "", suburb: "", state: "", postcode: "" });
  const nav = useNavigate();

  const load = () => listProperties().then(setItems).catch((e) => toast.error(e.message));
  useEffect(() => { void load(); }, []);

  const filtered = (items ?? []).filter((p) => {
    if (!q.trim()) return true;
    const s = q.toLowerCase();
    return [p.address_line1, p.suburb, p.state, p.postcode].some((v) => v?.toLowerCase().includes(s));
  });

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
    <div>
      <PageHeader title="Properties" subtitle="Sites · timelines · health" back="/more" />
      <div className="px-4 pt-4 space-y-3">
        <Input placeholder="Search address, suburb, postcode" value={q} onChange={(e) => setQ(e.target.value)} />
        {items === null ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : filtered.length === 0 ? (
          <div className="surface rounded-2xl border border-border p-6 text-center">
            <Building2 className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
            <p className="text-sm text-muted-foreground mb-3">No properties yet.</p>
            <Button size="sm" onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-1" /> Add property</Button>
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((p) => (
              <Link key={p.id} to="/more/properties/$id" params={{ id: p.id }}
                className="flex items-center gap-3 surface rounded-2xl p-4 border border-border shadow-card">
                <div className="grid place-items-center h-11 w-11 rounded-xl gradient-primary text-primary-foreground">
                  <Building2 className="h-5 w-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold truncate">{p.address_line1}</p>
                  <p className="text-xs text-muted-foreground truncate">{formatPropertyAddress(p)}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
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
