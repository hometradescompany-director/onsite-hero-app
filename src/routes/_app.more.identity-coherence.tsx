// Identity Coherence console — should one identity take on more scope, or
// hand it to another? Pure evaluation; advice only.
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Boundary, Chip, Panel, Verdict, consoleHead } from "@/components/module-console/ConsoleKit";
import { evaluateCoherenceBudget } from "@/modules/identity-coherence";

export const Route = createFileRoute("/_app/more/identity-coherence")({
  component: IdentityCoherenceConsole,
  head: () =>
    consoleHead(
      "Identity Coherence",
      "Work out whether a person, role or agent can take on more scope, or whether it should be delegated.",
    ),
});

const TITLE = {
  extend: "Extend — there is room to take this on",
  delegate: "Delegate — hand this to another identity",
  hold: "Hold — not enough is known to decide",
} as const;

function Dial({
  id,
  label,
  value,
  max,
  step,
  onChange,
  display,
}: {
  id: string;
  label: string;
  value: number;
  max: number;
  step: number;
  onChange: (n: number) => void;
  display: string;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id} className="text-[11.5px]">
          {label}
        </Label>
        <span className="text-[11.5px] tabular-nums text-muted-foreground">{display}</span>
      </div>
      <Slider id={id} aria-label={label} value={[value]} min={0} max={max} step={step} onValueChange={(v) => onChange(v[0] ?? 0)} />
    </div>
  );
}

function IdentityCoherenceConsole() {
  const [current, setCurrent] = useState(4);
  const [proposed, setProposed] = useState(2);
  const [trust, setTrust] = useState(0.7);
  const [attention, setAttention] = useState(0.6);
  const [mix, setMix] = useState(0.3);
  const [trustKnown, setTrustKnown] = useState(true);
  const [attentionKnown, setAttentionKnown] = useState(true);

  const decision = evaluateCoherenceBudget({
    identity: "rehearsal",
    currentScopeCount: current,
    proposedScopeCount: proposed,
    heterogeneity: mix,
    ...(trustKnown ? { trust } : {}),
    ...(attentionKnown ? { attention } : {}),
  });
  const pct = (n: number) => `${Math.round(n * 100)}%`;

  return (
    <div>
      <PageHeader title="Identity Coherence" subtitle="Take on more, or delegate?" back="/more" />
      <div className="mx-auto max-w-3xl space-y-4 p-4">
        <Boundary>
          Advice from a candidate rule, not a decision. The trust and attention figures are ones you
          enter — Atlas does not measure them yet — and nothing here is saved or applied to anyone.
        </Boundary>

        <Panel title="The load" hint="A scope is a distinct area someone is responsible for.">
          <Dial id="ic-current" label="Scopes held today" value={current} max={15} step={1} onChange={setCurrent} display={String(current)} />
          <Dial id="ic-proposed" label="Scopes being added" value={proposed} max={10} step={1} onChange={setProposed} display={String(proposed)} />
          <Dial id="ic-mix" label="How different the scopes are from each other" value={mix} max={1} step={0.05} onChange={setMix} display={pct(mix)} />
        </Panel>

        <Panel title="The capacity" hint="Switch either off when it is genuinely unknown.">
          <div className="flex flex-wrap gap-1.5">
            <Chip on={trustKnown} onClick={() => setTrustKnown((v) => !v)}>Trust is known</Chip>
            <Chip on={attentionKnown} onClick={() => setAttentionKnown((v) => !v)}>Attention is known</Chip>
          </div>
          {trustKnown && <Dial id="ic-trust" label="Trust" value={trust} max={1} step={0.05} onChange={setTrust} display={pct(trust)} />}
          {attentionKnown && <Dial id="ic-attention" label="Attention available" value={attention} max={1} step={0.05} onChange={setAttention} display={pct(attention)} />}
        </Panel>

        <Panel title="Recommendation">
          <div data-recommendation={decision.recommendation}>
            <Verdict ok={decision.recommendation === "extend"} testId="coherence-verdict" title={TITLE[decision.recommendation]}>
              {decision.reason}
            </Verdict>
          </div>
          <dl className="grid grid-cols-3 gap-2 text-center">
            {[
              ["Projected load", pct(decision.projectedLoad)],
              ["Headroom", pct(decision.headroom)],
              ["Confidence", pct(decision.confidence)],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl border border-border/60 p-2.5">
                <dd className="text-[15px] font-semibold tabular-nums">{v}</dd>
                <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">{k}</dt>
              </div>
            ))}
          </dl>
        </Panel>
      </div>
    </div>
  );
}
