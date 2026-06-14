import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useCustomTemplates, newId, type CustomTemplateKind } from "@/lib/custom-templates";

type Props = {
  kind: CustomTemplateKind;
  open: boolean;
  onOpenChange: (v: boolean) => void;
};

const TITLES: Record<CustomTemplateKind, string> = {
  quotes: "New quote template",
  followups: "New follow-up template",
  variations: "New variation template",
  inspections: "New inspection report",
  deposits: "New deposit request",
};

function splitLines(s: string) {
  return s.split("\n").map((x) => x.trim()).filter(Boolean);
}

export function AddTemplateDialog({ kind, open, onOpenChange }: Props) {
  const { add } = useCustomTemplates(kind);

  // Shared
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  // Quotes
  const [category, setCategory] = useState("");
  const [inclusions, setInclusions] = useState("");
  const [exclusions, setExclusions] = useState("");
  const [priceFrom, setPriceFrom] = useState("");
  const [tags, setTags] = useState("");
  // Follow-ups / deposits
  const [channel, setChannel] = useState("either");
  const [stageOrTone, setStageOrTone] = useState("lead");
  // Variations
  const [trigger, setTrigger] = useState("");
  const [pricingHint, setPricingHint] = useState("");
  // Inspections
  const [scope, setScope] = useState("");
  const [recommendations, setRecommendations] = useState("");

  const reset = () => {
    setName(""); setBody(""); setCategory(""); setInclusions(""); setExclusions("");
    setPriceFrom(""); setTags(""); setChannel("either"); setStageOrTone("lead");
    setTrigger(""); setPricingHint(""); setScope(""); setRecommendations("");
  };

  const close = (v: boolean) => { if (!v) reset(); onOpenChange(v); };

  const save = () => {
    if (!name.trim()) return toast.error("Name is required");
    const id = newId(kind);
    try {
      if (kind === "quotes") {
        add({
          id, name: name.trim(), category: category.trim() || "General",
          summary: body.trim(),
          inclusions: splitLines(inclusions),
          exclusions: splitLines(exclusions),
          estimateHours: { low: 1, high: 4 },
          priceFrom: priceFrom ? Number(priceFrom) : undefined,
          tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
        } as any);
      } else if (kind === "followups") {
        add({ id, title: name.trim(), stage: stageOrTone as any, channel: channel as any, body: body.trim() } as any);
      } else if (kind === "variations") {
        add({ id, title: name.trim(), trigger: trigger.trim(), body: body.trim(), pricingHint: pricingHint.trim() } as any);
      } else if (kind === "inspections") {
        add({
          id, name: name.trim(), scope: scope.trim(),
          sections: [{ heading: "Checks", checks: splitLines(body) }],
          recommendationsBlock: recommendations.trim(),
        } as any);
      } else if (kind === "deposits") {
        add({ id, title: name.trim(), tone: stageOrTone as any, channel: channel as any, body: body.trim() } as any);
      }
      toast.success("Template added");
      close(false);
    } catch (e: any) {
      toast.error(e?.message ?? "Could not add template");
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{TITLES[kind]}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>{kind === "quotes" || kind === "inspections" ? "Name" : "Title"}</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
          </div>

          {kind === "quotes" && (
            <>
              <div><Label>Category</Label><Input value={category} onChange={(e) => setCategory(e.target.value)} maxLength={60} placeholder="Roofing, Carpentry…" /></div>
              <div><Label>Summary</Label><Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} maxLength={500} /></div>
              <div><Label>Inclusions (one per line)</Label><Textarea value={inclusions} onChange={(e) => setInclusions(e.target.value)} rows={3} /></div>
              <div><Label>Exclusions (one per line)</Label><Textarea value={exclusions} onChange={(e) => setExclusions(e.target.value)} rows={2} /></div>
              <div className="grid grid-cols-2 gap-2">
                <div><Label>Price from ($)</Label><Input type="number" value={priceFrom} onChange={(e) => setPriceFrom(e.target.value)} /></div>
                <div><Label>Tags (comma)</Label><Input value={tags} onChange={(e) => setTags(e.target.value)} /></div>
              </div>
            </>
          )}

          {kind === "followups" && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label>Stage</Label>
                  <select className="w-full rounded-md border border-border bg-background px-2 py-2 text-sm" value={stageOrTone} onChange={(e) => setStageOrTone(e.target.value)}>
                    {["lead","quote-sent","quote-cold","post-job","review","maintenance","win-back"].map((s) => <option key={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <Label>Channel</Label>
                  <select className="w-full rounded-md border border-border bg-background px-2 py-2 text-sm" value={channel} onChange={(e) => setChannel(e.target.value)}>
                    {["sms","email","either"].map((c) => <option key={c}>{c}</option>)}
                  </select>
                </div>
              </div>
              <div><Label>Message body</Label><Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={6} maxLength={1500} /></div>
            </>
          )}

          {kind === "variations" && (
            <>
              <div><Label>Trigger</Label><Input value={trigger} onChange={(e) => setTrigger(e.target.value)} maxLength={200} /></div>
              <div><Label>Customer note</Label><Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={5} maxLength={1500} /></div>
              <div><Label>Pricing hint</Label><Input value={pricingHint} onChange={(e) => setPricingHint(e.target.value)} maxLength={200} /></div>
            </>
          )}

          {kind === "inspections" && (
            <>
              <div><Label>Scope</Label><Input value={scope} onChange={(e) => setScope(e.target.value)} maxLength={200} /></div>
              <div><Label>Checks (one per line)</Label><Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={6} /></div>
              <div><Label>Recommendations</Label><Textarea value={recommendations} onChange={(e) => setRecommendations(e.target.value)} rows={3} /></div>
            </>
          )}

          {kind === "deposits" && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label>Tone</Label>
                  <select className="w-full rounded-md border border-border bg-background px-2 py-2 text-sm" value={stageOrTone} onChange={(e) => setStageOrTone(e.target.value)}>
                    {["warm","formal","brief","urgent","premium"].map((s) => <option key={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <Label>Channel</Label>
                  <select className="w-full rounded-md border border-border bg-background px-2 py-2 text-sm" value={channel} onChange={(e) => setChannel(e.target.value)}>
                    {["sms","email","either"].map((c) => <option key={c}>{c}</option>)}
                  </select>
                </div>
              </div>
              <div><Label>Message body</Label><Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={6} maxLength={1500} /></div>
            </>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => close(false)}>Cancel</Button>
          <Button onClick={save}>Save template</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
