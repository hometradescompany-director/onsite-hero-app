// Token calculator — local estimate only. No model is called and nothing is stored.
import { useMemo, useState } from "react";
import { Calculator, Copy } from "lucide-react";
import { toast } from "sonner";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  buildTokenEstimate,
  FINGERPRINT_GRID,
  TOKEN_ESTIMATE_MODELS,
  type CloudBudgetSettings,
} from "@/modules/cloud";

const PALETTE = [
  "bg-primary",
  "bg-primary/60",
  "bg-primary/25",
  "bg-muted-foreground/50",
  "bg-muted",
  "bg-accent",
];

const VERDICT_TONE: Record<string, string> = {
  allow: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  require_approval: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  deny: "bg-red-500/15 text-red-400 border-red-500/30",
};

const VERDICT_LABEL: Record<string, string> = {
  allow: "Allowed",
  require_approval: "Needs approval",
  deny: "Denied",
};

interface Props {
  settings: CloudBudgetSettings;
  spentTodayAud: number;
  spentThisMonthAud: number;
}

export function TokenCalculatorCard({ settings, spentTodayAud, spentThisMonthAud }: Props) {
  const [model, setModel] = useState(TOKEN_ESTIMATE_MODELS[0] ?? "gemini-2.5-flash");
  const [text, setText] = useState("");
  const [maxOutputTokens, setMaxOutputTokens] = useState(1024);
  const [calls, setCalls] = useState(1);

  const estimate = useMemo(
    () =>
      buildTokenEstimate({
        model,
        text,
        maxOutputTokens,
        calls,
        spentTodayAud,
        spentThisMonthAud,
        settings,
      }),
    [model, text, maxOutputTokens, calls, spentTodayAud, spentThisMonthAud, settings],
  );

  const copyDigest = async () => {
    try {
      await navigator.clipboard.writeText(estimate.digest);
      toast.success("Fingerprint copied.");
    } catch {
      toast.error("Clipboard unavailable.");
    }
  };

  return (
    <section id="token-calculator">
      <SectionHeader
        className="px-4 mt-6"
        title="Token calculator"
        eyebrow="Local estimate and input fingerprint — no model is called"
      />
      <div className="px-4">
        <HtcCard>
          <div className="p-4 space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="token-model">Model</Label>
                <select
                  id="token-model"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  {TOKEN_ESTIMATE_MODELS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="token-max-output">Max output tokens</Label>
                <Input
                  id="token-max-output"
                  type="number"
                  min={0}
                  value={maxOutputTokens}
                  onChange={(e) => setMaxOutputTokens(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="token-calls">Calls</Label>
                <Input
                  id="token-calls"
                  type="number"
                  min={1}
                  value={calls}
                  onChange={(e) => setCalls(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="token-text">Input text</Label>
              <Textarea
                id="token-text"
                rows={5}
                placeholder="Paste the prompt or document text to price…"
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
              <Stat label="Input tokens" value={estimate.inputTokens.toLocaleString()} />
              <Stat label="Output tokens" value={estimate.outputTokens.toLocaleString()} />
              <Stat label="Per call" value={`A$${estimate.perCallAud.toFixed(4)}`} />
              <Stat label={`Total × ${estimate.calls}`} value={`A$${estimate.totalAud.toFixed(4)}`} />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className={`text-[11px] px-2 py-0.5 rounded-full border ${VERDICT_TONE[estimate.verdict]}`}>
                {VERDICT_LABEL[estimate.verdict]}
              </span>
              <span className="text-xs text-muted-foreground">{estimate.reason}</span>
              {!estimate.knownModel && (
                <span className="text-xs text-amber-400">Unlisted model — conservative fallback rate applied.</span>
              )}
            </div>

            <div className="flex items-center gap-3 pt-1">
              <div
                className="grid gap-0.5 rounded-md border border-border p-1"
                style={{ gridTemplateColumns: `repeat(${FINGERPRINT_GRID}, 0.75rem)` }}
                role="img"
                aria-label={`Input fingerprint ${estimate.digest}`}
              >
                {estimate.fingerprintCells.map((cell, i) => (
                  <span key={i} className={`h-3 w-3 rounded-[2px] ${PALETTE[cell]}`} />
                ))}
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">Input fingerprint</p>
                <p className="font-mono text-xs truncate">{estimate.digest}</p>
              </div>
              <Button size="sm" variant="outline" onClick={copyDigest} aria-label="Copy fingerprint">
                <Copy className="h-3.5 w-3.5" />
                Copy
              </Button>
              <Calculator className="h-4 w-4 text-muted-foreground ml-auto hidden sm:block" />
            </div>
          </div>
        </HtcCard>
      </div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border p-2">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="font-semibold">{value}</p>
    </div>
  );
}
