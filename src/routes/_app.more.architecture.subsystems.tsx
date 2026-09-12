// Subsystem map — read-only architecture inspection surface.
//
// Renders the repository-derived subsystem inventory: A/B/C/D/E classification,
// owner spine layer, truth owner, interface mode, resolved dependency edges,
// unresolved classifications, boundary crossings, prohibited crossings and the
// provenance of the derivation itself.
//
// Nothing on this page mutates architecture, promotes a system, executes an
// integration or grants authority. There are no forms, no mutations and no
// server functions.
import { createFileRoute } from "@tanstack/react-router";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Chip, KV } from "@/components/software/primitives";
import {
  DERIVATION_PROVENANCE,
  MAP_NO_CLAIMS,
  SUBSYSTEM_MAP,
  UNRESOLVED,
  classCrossings,
  danglingClassifications,
  finerGrainedDeclarations,
  unresolvedClassifications,
  unresolvedEdges,
  unresolvedSpineLayers,
  type MappedSubsystem,
} from "@/atlas/subsystem-map";
import {
  BOUNDARY_EDGES,
  CLASS_DISPOSITION,
  CLASS_LABEL,
  CLASS_ORDER,
  CLASSIFICATION_NO_CLAIMS,
  MUST_NEVER_CROSS,
} from "@/atlas/subsystems";

export const Route = createFileRoute("/_app/more/architecture/subsystems")({
  head: () => ({
    meta: [
      { title: "Subsystem Map — Atlas" },
      {
        name: "description",
        content:
          "Repository-derived subsystem inventory: A–E classification, spine layer, truth owner, interface mode, real import edges, unresolved findings and prohibited crossings. Inspection only.",
      },
      { property: "og:title", content: "Subsystem Map — Atlas" },
      {
        property: "og:description",
        content: "What exists, who owns it, what it depends on, and what is still unresolved.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SubsystemMapPage,
});

const CLASS_TONE: Record<string, string> = {
  A: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
  B: "text-sky-400 border-sky-500/30 bg-sky-500/10",
  C: "text-primary border-primary/40 bg-primary/10",
  D: "text-amber-400 border-amber-500/30 bg-amber-500/10",
  E: "text-muted-foreground border-border bg-muted/30",
  unresolved: "text-amber-400 border-amber-500/30 bg-amber-500/10",
};

function Row({ s }: { s: MappedSubsystem }) {
  return (
    <div className="rounded-lg border border-border/60 p-3 text-sm" data-testid="subsystem-row">
      <div className="flex flex-wrap items-center gap-2">
        <Chip className={CLASS_TONE[s.klass] ?? CLASS_TONE["unresolved"]}>{s.klass}</Chip>
        <code className="font-mono text-xs">{s.path}</code>
        <span className="text-muted-foreground">{s.name}</span>
      </div>
      <div className="mt-2 grid gap-1 sm:grid-cols-2">
        <KV label="Spine layer">{s.spineLayer}</KV>
        <KV label="Truth owner">{s.truthOwner}</KV>
        <KV label="Interface">{s.interfaceMode}</KV>
        <KV label="Files observed">{String(s.fileCount)}</KV>
        <KV label="Depends on">{s.dependsOn.length ? s.dependsOn.map((e) => e.to).join(", ") : "none observed"}</KV>
        <KV label="Depended on by">{s.dependedOnBy.length ? s.dependedOnBy.map((e) => e.from).join(", ") : "none observed"}</KV>
      </div>
      {s.rationale !== UNRESOLVED && <p className="mt-2 text-xs text-muted-foreground">{s.rationale}</p>}
    </div>
  );
}

function SubsystemMapPage() {
  const unresolvedClass = unresolvedClassifications();
  const unresolvedSpine = unresolvedSpineLayers();
  const badEdges = unresolvedEdges();
  const crossings = classCrossings();
  const dangling = danglingClassifications();
  const finer = finerGrainedDeclarations();

  return (
    <main className="space-y-6 p-4 sm:p-6">
      <SectionHeader eyebrow="Architecture" title="Subsystem map" />
      <p className="px-1 text-xs text-muted-foreground">
        Derived from the repository, joined to the governed classification. Inspection only — this page changes
        nothing.
      </p>

      <HtcCard>
        <h2 className="text-sm font-semibold">Derivation provenance</h2>
        <div className="mt-2 grid gap-1 text-sm">
          <KV label="Generator">{DERIVATION_PROVENANCE.generator}</KV>
          <KV label="Regenerate">{DERIVATION_PROVENANCE.regenerateCommand}</KV>
          <KV label="Drift check">{DERIVATION_PROVENANCE.driftCheckCommand}</KV>
          <KV label="Standing">{DERIVATION_PROVENANCE.standing}</KV>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">{DERIVATION_PROVENANCE.method}</p>
        <ul className="mt-2 list-disc pl-5 text-xs text-muted-foreground">
          {DERIVATION_PROVENANCE.limits.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </HtcCard>

      <HtcCard>
        <h2 className="text-sm font-semibold">Classification rubric</h2>
        <div className="mt-2 space-y-1 text-sm">
          {CLASS_ORDER.map((k) => (
            <div key={k} className="flex flex-wrap items-baseline gap-2">
              <Chip className={CLASS_TONE[k]!}>{k}</Chip>
              <span>{CLASS_LABEL[k]}</span>
              <span className="text-xs text-muted-foreground">{CLASS_DISPOSITION[k]}</span>
            </div>
          ))}
        </div>
      </HtcCard>

      <HtcCard>
        <h2 className="text-sm font-semibold">Unresolved findings</h2>
        <div className="mt-2 grid gap-1 text-sm">
          <KV label="Unresolved classifications">{unresolvedClass.length ? unresolvedClass.map((s) => s.path).join(", ") : "none"}</KV>
          <KV label="Unresolved spine layers">{unresolvedSpine.length ? unresolvedSpine.map((s) => s.path).join(", ") : "none"}</KV>
          <KV label="Unresolved dependency edges">
            {badEdges.length ? badEdges.map((e) => `${e.from} to ${e.to}`).join(", ") : "none"}
          </KV>
          <KV label="Dangling declarations">{dangling.length ? dangling.map((s) => s.path).join(", ") : "none"}</KV>
          <KV label="Finer-grained declarations">{String(finer.length)}</KV>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Unresolved is a typed state, not a default. Nothing here is treated as class A, B, C, D or E until it is
          established by a governed declaration.
        </p>
      </HtcCard>

      <HtcCard>
        <h2 className="text-sm font-semibold">Modules ({SUBSYSTEM_MAP.length})</h2>
        <div className="mt-3 space-y-2">
          {SUBSYSTEM_MAP.map((s) => (
            <Row key={s.path} s={s} />
          ))}
        </div>
      </HtcCard>

      <HtcCard>
        <h2 className="text-sm font-semibold">Boundary crossings</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Declared product boundary edges, and every derived import edge that crosses a class boundary.
        </p>
        <div className="mt-2 space-y-1 text-sm">
          {BOUNDARY_EDGES.map((e) => (
            <div key={`${e.from}-${e.to}-${e.carries}`} className="rounded border border-border/60 p-2">
              <div className="font-mono text-xs">
                {e.from} → {e.to}
              </div>
              <div className="text-xs text-muted-foreground">
                carries {e.carries} · {e.mode} · authoritative: {e.authoritative}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-3 space-y-1">
          <h3 className="text-xs font-semibold uppercase text-muted-foreground">
            Derived class crossings ({crossings.length})
          </h3>
          {crossings.map((c) => (
            <div key={`${c.from}-${c.to}`} className="font-mono text-xs text-muted-foreground">
              {c.from} [{c.fromClass}] → {c.to} [{c.toClass}] ×{c.occurrences}
            </div>
          ))}
        </div>
      </HtcCard>

      <HtcCard>
        <h2 className="text-sm font-semibold">Must never cross</h2>
        <ul className="mt-2 space-y-1 text-sm">
          {MUST_NEVER_CROSS.map((m) => (
            <li key={m.subject}>
              <span className="font-medium">{m.subject}</span>
              <span className="text-xs text-muted-foreground"> — {m.reason}</span>
            </li>
          ))}
        </ul>
      </HtcCard>

      <HtcCard>
        <h2 className="text-sm font-semibold">No claims</h2>
        <ul className="mt-2 list-disc pl-5 text-xs text-muted-foreground">
          {[...MAP_NO_CLAIMS, ...CLASSIFICATION_NO_CLAIMS].map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </HtcCard>
    </main>
  );
}
