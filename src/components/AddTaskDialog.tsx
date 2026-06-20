import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useCustomTasks, newTaskId } from "@/lib/custom-tasks";
import { TASK_TYPES, TASK_STATUSES, type TaskType, type TaskStatus } from "@/lib/task-library";
import { toast } from "sonner";

export function AddTaskDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { add } = useCustomTasks();
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [type, setType] = useState<TaskType>("service");
  const [status, setStatus] = useState<TaskStatus>("active");
  const [description, setDescription] = useState("");
  const [templateMessage, setTemplateMessage] = useState("");
  const [sopText, setSopText] = useState("");
  const [tools, setTools] = useState("");
  const [materials, setMaterials] = useState("");
  const [safety, setSafety] = useState("");
  const [pricing, setPricing] = useState("");

  const reset = () => {
    setName(""); setCategory(""); setType("service"); setStatus("active");
    setDescription(""); setTemplateMessage(""); setSopText("");
    setTools(""); setMaterials(""); setSafety(""); setPricing("");
  };

  const splitLines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);

  const submit = () => {
    if (!name.trim()) { toast.error("Task name required"); return; }
    add({
      id: newTaskId(),
      name: name.trim(),
      category: category.trim() || "Other",
      type,
      description: description.trim() || "To be completed",
      internalNotes: "To be completed",
      customerNotes: "To be completed",
      templateMessage: templateMessage.trim() || "To be completed",
      sopSteps: splitLines(sopText).length ? splitLines(sopText) : ["To be completed"],
      requiredTools: splitLines(tools),
      requiredMaterials: splitLines(materials),
      safetyConsiderations: splitLines(safety),
      estimatedHours: null,
      pricingGuidance: pricing.trim() || "To be completed",
      relatedServices: [],
      relatedQuoteItems: [],
      relatedMessages: [],
      status,
      source: "user",
      updatedAt: Date.now(),
    });
    toast.success("Task added");
    reset();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Add task</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <Input placeholder="Task name *" value={name} onChange={(e) => setName(e.target.value)} />
          <div className="grid grid-cols-2 gap-2">
            <Input placeholder="Category" value={category} onChange={(e) => setCategory(e.target.value)} />
            <select value={type} onChange={(e) => setType(e.target.value as TaskType)} className="rounded-md border border-border bg-background px-3 py-2 text-sm">
              {TASK_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <select value={status} onChange={(e) => setStatus(e.target.value as TaskStatus)} className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm">
            {TASK_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <Textarea placeholder="Description / when to use" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
          <Textarea placeholder="Template message (customer-facing)" value={templateMessage} onChange={(e) => setTemplateMessage(e.target.value)} rows={3} />
          <Textarea placeholder="SOP steps (one per line)" value={sopText} onChange={(e) => setSopText(e.target.value)} rows={4} />
          <Textarea placeholder="Required tools (one per line)" value={tools} onChange={(e) => setTools(e.target.value)} rows={2} />
          <Textarea placeholder="Required materials (one per line)" value={materials} onChange={(e) => setMaterials(e.target.value)} rows={2} />
          <Textarea placeholder="Safety considerations (one per line)" value={safety} onChange={(e) => setSafety(e.target.value)} rows={2} />
          <Input placeholder="Pricing guidance (e.g. From $480)" value={pricing} onChange={(e) => setPricing(e.target.value)} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit}>Save task</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
