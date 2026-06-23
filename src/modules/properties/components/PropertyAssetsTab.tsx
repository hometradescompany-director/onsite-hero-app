import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  createPropertyAsset, deletePropertyAsset, listPropertyAssets,
} from "@/modules/properties/lib/assets.functions";
import {
  PROPERTY_ASSET_CATEGORIES, type PropertyAssetCategory, type PropertyAssetRow,
} from "@/modules/properties/types";
import { toast } from "sonner";
import { useEffect } from "react";

interface Props { propertyId: string }

export function PropertyAssetsTab({ propertyId }: Props) {
  const [assets, setAssets] = useState<PropertyAssetRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);

  const reload = async () => {
    try {
      const rows = await listPropertyAssets({ data: { property_id: propertyId } });
      setAssets(rows);
    } catch (e: any) { toast.error(e.message); }
    finally { setLoading(false); }
  };
  useEffect(() => { void reload(); }, [propertyId]);

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this asset?")) return;
    try {
      await deletePropertyAsset({ data: { id } });
      toast.success("Asset removed");
      void reload();
    } catch (e: any) { toast.error(e.message); }
  };

  const grouped = assets.reduce<Record<string, PropertyAssetRow[]>>((acc, a) => {
    (acc[a.category] ??= []).push(a); return acc;
  }, {});

  return (
    <div className="space-y-3 mt-3">
      <div className="flex items-center justify-between px-1">
        <p className="text-xs text-muted-foreground">
          What physically exists at this property — roof, gutters, solar, HWS, decks, etc.
        </p>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm" variant="outline" className="h-7 text-xs">
              <Plus className="h-3 w-3 mr-1" />Add asset
            </Button>
          </DialogTrigger>
          <AddAssetDialog
            propertyId={propertyId}
            onSaved={() => { setOpen(false); void reload(); }}
          />
        </Dialog>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground text-center py-6">Loading…</p>
      ) : assets.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-6">
          No assets recorded. Add the first one — start with the roof.
        </p>
      ) : (
        Object.entries(grouped).map(([cat, items]) => (
          <div key={cat}>
            <p className="text-xs font-semibold uppercase text-muted-foreground px-1 mb-1">{cat}</p>
            <div className="space-y-2">
              {items.map((a) => (
                <div key={a.id} className="surface rounded-xl border border-border p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{a.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {[a.subtype, a.brand, a.model].filter(Boolean).join(" · ") || "—"}
                      </p>
                      <div className="flex flex-wrap gap-1 mt-2">
                        {a.installed_at && <Badge variant="outline" className="text-[10px]">Installed {a.installed_at}</Badge>}
                        {a.warranty_until && <Badge variant="outline" className="text-[10px]">Warranty → {a.warranty_until}</Badge>}
                        {a.last_inspection_at && <Badge variant="outline" className="text-[10px]">Last inspection {a.last_inspection_at}</Badge>}
                        {a.condition && <Badge variant={a.condition === "critical" ? "destructive" : "secondary"} className="text-[10px]">{a.condition}</Badge>}
                      </div>
                      {a.notes && <p className="text-xs mt-2 text-muted-foreground">{a.notes}</p>}
                    </div>
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => handleDelete(a.id)}>
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
}

function AddAssetDialog({ propertyId, onSaved }: { propertyId: string; onSaved: () => void }) {
  const [category, setCategory] = useState<PropertyAssetCategory>("roofing");
  const [name, setName] = useState("");
  const [subtype, setSubtype] = useState("");
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [installed, setInstalled] = useState("");
  const [warranty, setWarranty] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!name.trim()) { toast.error("Name required"); return; }
    setSaving(true);
    try {
      await createPropertyAsset({ data: {
        property_id: propertyId, category, name,
        subtype: subtype || null, brand: brand || null, model: model || null,
        installed_at: installed || null, warranty_until: warranty || null,
        notes: notes || null,
      } });
      toast.success("Asset added");
      onSaved();
    } catch (e: any) { toast.error(e.message); }
    finally { setSaving(false); }
  };

  return (
    <DialogContent>
      <DialogHeader><DialogTitle>Add property asset</DialogTitle></DialogHeader>
      <div className="space-y-3">
        <div>
          <Label>Category</Label>
          <Select value={category} onValueChange={(v) => setCategory(v as PropertyAssetCategory)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {PROPERTY_ASSET_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>Name</Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Main roof, Eastern gutter run, HWS" />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div><Label>Subtype</Label><Input value={subtype} onChange={(e) => setSubtype(e.target.value)} placeholder="concrete tile / colorbond / inverter" /></div>
          <div><Label>Brand</Label><Input value={brand} onChange={(e) => setBrand(e.target.value)} /></div>
          <div><Label>Model</Label><Input value={model} onChange={(e) => setModel(e.target.value)} /></div>
          <div><Label>Installed</Label><Input type="date" value={installed} onChange={(e) => setInstalled(e.target.value)} /></div>
          <div className="col-span-2"><Label>Warranty until</Label><Input type="date" value={warranty} onChange={(e) => setWarranty(e.target.value)} /></div>
        </div>
        <div><Label>Notes</Label><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} /></div>
      </div>
      <DialogFooter>
        <Button onClick={save} disabled={saving}>{saving ? "Saving…" : "Add asset"}</Button>
      </DialogFooter>
    </DialogContent>
  );
}
