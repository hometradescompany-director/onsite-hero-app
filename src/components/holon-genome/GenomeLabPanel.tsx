// Genome lab — read-only, text-first.
//
// Owns: nothing. Replays the five synthetic scenarios from
//       `@/modules/holon-genome` in memory. No storage, no network, no events,
//       no authority, no agents. Step position is local view state only.
import { useMemo, useState } from "react";
import { HtcCard } from "@/components/htc";
import { Chip } from "@/components/software/primitives";
import {
  GENOME_SCENARIOS,
  ICHINEN_SANZEN,
  replayScenario,
  type HolonGenomeSnapshot,
} from "@/modules/holon-genome";

const BADGES = ["Projection", "Simulated", "No authority", "Sameness unknown"] as const;

function focusText(s: HolonGenomeSnapshot): string {
  const label = (id: string) => s.field.possibilities.find((p) => p.id === id)?.label ?? id;
  if (s.focus.kind === "allocated") return `Allocated to ${label(s.focus.possibilityId)}`;
  if (s.focus.kind === "released") return `Released (last: ${label(s.focus.lastPossibilityId)})`;
  return "Unallocated";
}

function Row({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-0.5 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-3">
      <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">{term}</dt>
      <dd className="min-w-0 break-words text-[12px] leading-snug text-foreground/90">{children}</dd>
    </div>
  );
}

function Summary({ s }: { s: HolonGenomeSnapshot }) {
  return (
    <dl className="space-y-1.5">
      <Row term="Orientations">
        {s.orientations.length === 0
          ? "None inherited"
          : s.orientations.map((o) => `${o.attractor} (${o.register}, ${o.standing})`).join("; ")}
      </Row>
      <Row term="Focus">{focusText(s)}</Row>
      <Row term="Encounters">{s.encounters.length}</Row>
      <Row term="Relationships">
        {s.relationships.length === 0
          ? "None"
          : s.relationships.map((r) => `${r.relation} ${r.withRef} (${r.standing})`).join("; ")}
      </Row>
      <Row term="Names">
        {s.names.length === 0
          ? "Unnamed"
          : s.names.map((n) => `"${n.name}" — ${n.disposition}`).join("; ")}
      </Row>
    </dl>
  );
}

export function GenomeLabPanel() {
  const [scenarioIndex, setScenarioIndex] = useState(0);
  const [step, setStep] = useState(0);
  const runs = useMemo(() => GENOME_SCENARIOS.map((sc) => replayScenario(sc)), []);

  const scenario = GENOME_SCENARIOS[scenarioIndex] ?? GENOME_SCENARIOS[0];
  const run = runs[scenarioIndex] ?? runs[0];
  if (!scenario || !run || run.snapshots.length === 0) {
    return <p className="text-[12px] text-muted-foreground">No scenario could be replayed.</p>;
  }
  const lastStep = run.snapshots.length - 1;
  const at = Math.min(step, lastStep);
  const snapshot = run.snapshots[at] ?? run.snapshots[0]!;
  const event = snapshot.events[snapshot.events.length - 1];
  const stepLabel = at === 0 ? "Seed the genome" : (scenario.steps[at - 1]?.label ?? "Step");
  const reading = ICHINEN_SANZEN.project(snapshot);

  const firstNamed = run.snapshots.findIndex((s) => s.names.length > 0);
  const before = firstNamed > 0 ? run.snapshots[firstNamed - 1] : undefined;
  const after = run.snapshots[lastStep];

  const button =
    "min-h-11 rounded-xl border border-border/60 px-3 py-2 text-[12px] font-semibold text-foreground transition hover:bg-card/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40";

  return (
    <section aria-labelledby="genome-lab-heading" className="min-w-0 space-y-4">
      <HtcCard className="space-y-3 p-4">
        <h2 id="genome-lab-heading" className="text-sm font-semibold text-foreground">
          Genome lab
        </h2>
        <p className="text-[12px] leading-relaxed text-muted-foreground">
          A worked model of how a Holon could take shape: orientation, focus, encounter, naming and
          return. These are five fixed, invented scenarios replayed on this screen. Nothing here is
          an agent, nothing is saved, and nothing here is aware of anything. “Genome” is an
          engineering metaphor for a generative pattern.
        </p>
        <ul aria-label="Standing of this lab" className="flex flex-wrap gap-1.5">
          {BADGES.map((b) => (
            <li key={b}>
              <Chip>{b}</Chip>
            </li>
          ))}
        </ul>
      </HtcCard>

      <HtcCard className="space-y-3 p-4">
        <label htmlFor="genome-scenario" className="block text-[11px] font-semibold text-foreground">
          Scenario
        </label>
        <select
          id="genome-scenario"
          value={scenarioIndex}
          onChange={(e) => {
            setScenarioIndex(Number(e.target.value));
            setStep(0);
          }}
          className="min-h-11 w-full min-w-0 rounded-xl border border-border/60 bg-card/40 px-3 text-[13px] text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {GENOME_SCENARIOS.map((sc, i) => (
            <option key={sc.id} value={i}>
              {sc.title}
            </option>
          ))}
        </select>
        <p className="text-[12px] leading-snug text-muted-foreground">{scenario.summary}</p>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={button} disabled={at === 0} onClick={() => setStep(at - 1)}>
            Step back
          </button>
          <button
            type="button"
            className={button}
            disabled={at === lastStep}
            onClick={() => setStep(at + 1)}
          >
            Step forward
          </button>
          <button type="button" className={button} disabled={at === 0} onClick={() => setStep(0)}>
            Reset
          </button>
        </div>
        <p aria-live="polite" className="text-[12px] font-semibold text-foreground">
          Step {at} of {lastStep}: {stepLabel}
        </p>
      </HtcCard>

      <HtcCard className="space-y-3 p-4">
        <h3 className="text-[12px] font-semibold text-foreground">State at this step</h3>
        <Summary s={snapshot} />
        <dl className="space-y-1.5 border-t border-border/40 pt-3">
          <Row term="Latest event">{event ? event.kind : "none"}</Row>
          <Row term="Fingerprint">
            <code className="break-all text-[11px]">{snapshot.headDigest}</code>
          </Row>
          <Row term="Follows">
            <code className="break-all text-[11px]">{event?.previousDigest ?? "none"}</code>
          </Row>
          <Row term="Authority">None. This model cannot hold or grant any.</Row>
        </dl>
        {snapshot.returnRecord ? (
          <dl className="space-y-1.5 border-t border-border/40 pt-3">
            <Row term="Returned">
              {snapshot.returnRecord.cause} → {snapshot.returnRecord.returnsToRef}
            </Row>
            <Row term="Inheritance">{snapshot.returnRecord.inheritance.join("; ") || "None"}</Row>
            <Row term="Resonance">
              {snapshot.returnRecord.semanticResonance.kind === "recorded"
                ? `${snapshot.returnRecord.semanticResonance.note} Recorded as resonance only; not causal evidence.`
                : "None recorded"}
            </Row>
            <Row term="Same entity?">
              Unknown. Lineage and resonance do not establish that a later form is the same one.
            </Row>
          </dl>
        ) : null}
      </HtcCard>

      <HtcCard className="space-y-3 p-4">
        <h3 className="text-[12px] font-semibold text-foreground">Before and after a name</h3>
        {before && after ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="min-w-0 space-y-2 rounded-xl border border-border/50 p-3">
              <p className="text-[11px] font-semibold text-foreground">Before any name</p>
              <Summary s={before} />
            </div>
            <div className="min-w-0 space-y-2 rounded-xl border border-border/50 p-3">
              <p className="text-[11px] font-semibold text-foreground">At the end of the scenario</p>
              <Summary s={after} />
            </div>
          </div>
        ) : (
          <p className="text-[12px] text-muted-foreground">
            No name is proposed in this scenario. The state above is the whole of it.
          </p>
        )}
        <p className="text-[11px] leading-snug text-muted-foreground">
          A name records a decision. It does not prove identity and grants nothing.
        </p>
      </HtcCard>

      <HtcCard className="space-y-2 p-4">
        <h3 className="text-[12px] font-semibold text-foreground">{ICHINEN_SANZEN.label}</h3>
        <dl className="space-y-1.5">
          <Row term="This moment">Read as holding all {reading.momentHolds.toLocaleString("en-AU")} coordinates</Row>
          <Row term="Emphasis">
            {reading.emphasis.factor} · {reading.emphasis.realm} ({reading.emphasisedCoordinateCount} of
            the coordinates)
          </Row>
          <Row term="Worlds">Not assessed. Nothing here can place a state in a world.</Row>
        </dl>
        <p className="text-[11px] leading-snug text-muted-foreground">{ICHINEN_SANZEN.traditionNote}</p>
      </HtcCard>
    </section>
  );
}
