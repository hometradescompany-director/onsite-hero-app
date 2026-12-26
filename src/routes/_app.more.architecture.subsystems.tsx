// Subsystem map — read-only architecture inspection surface.
//
// Renders the repository-derived subsystem inventory: A/B/C/D/E classification,
// owner spine layer, truth owner, interface mode, resolved dependency edges,
// unresolved classifications, boundary crossings, prohibited crossings and the
// provenance of the derivation itself.
//
// Nothing on this page mutates architecture, promotes a system, executes an
// integration or grants authority. There are no forms and no mutations. The
// map is read through one staff-checked server read, so it is not shipped
// to a browser that has not been confirmed as staff.
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Chip, KV } from "@/components/software/primitives";
import { getSubsystemMap } from "@/atlas/subsystem-map.functions";

type SubsystemMapView = Awaited<ReturnType<typeof getSubsystemMap>>;
type MappedSubsystemView = SubsystemMapView["subsystems"][number];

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

function Row({ s, unresolved }: { s: MappedSubsystemView; unresolved: string }) {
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
        <KV label="Depends on">{s.dependsOn.length ? s.dependsOn.join(", ") : "none observed"}</KV>
        <KV label="Depended on by">{s.dependedOnBy.length ? s.dependedOnBy.join(", ") : "none observed"}</KV>
      </div>
      {s.rationale !== unresolved && <p className="mt-2 text-xs text-muted-foreground">{s.rationale}</p>}
    </div>
  );
}

function SubsystemMapPage() {
  const { data, isPending, isError } = useQuery({
    queryKey: ["atlas", "subsystem-map"],
    queryFn: () => getSubsystemMap(),
    staleTime: Infinity,
    retry: false,
  });

  if (isPending) {
    return (
      <main className="p-4 sm:p-6">
        <p className="text-sm text-muted-foreground">Loading the subsystem map…</p>
      </main>
    );
  }
  if (isError || !data) {
    return (
      <main className="space-y-3 p-4 sm:p-6">
        <SectionHeader eyebrow="Architecture" title="Subsystem map" />
        <p role="alert" className="px-1 text-sm text-muted-foreground">
          The subsystem map could not be loaded. It is available to signed-in staff only.
        </p>
      </main>
    );
  }
  return <SubsystemMapView data={data} />;
}

function SubsystemMapView({ data }: { data: SubsystemMapView }) {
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
          <KV label="Generator">{data.provenance.generator}</KV>
          <KV label="Regenerate">{data.provenance.regenerateCommand}</KV>
          <KV label="Drift check">{data.provenance.driftCheckCommand}</KV>
          <KV label="Standing">{data.provenance.standing}</KV>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">{data.provenance.method}</p>
        <ul className="mt-2 list-disc pl-5 text-xs text-muted-foreground">
          {data.provenance.limits.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </HtcCard>

      <HtcCard>
        <h2 className="text-sm font-semibold">Classification rubric</h2>
        <div className="mt-2 space-y-1 text-sm">
          {data.rubric.map((r) => (
            <div key={r.klass} className="flex flex-wrap items-baseline gap-2">
              <Chip className={CLASS_TONE[r.klass] ?? CLASS_TONE["unresolved"]}>{r.klass}</Chip>
              <span>{r.label}</span>
              <span className="text-xs text-muted-foreground">{r.disposition}</span>
            </div>
          ))}
        </div>
      </HtcCard>

      <HtcCard>
        <h2 className="text-sm font-semibold">Unresolved findings</h2>
        <div className="mt-2 grid gap-1 text-sm">
          <KV label="Unresolved classifications">{data.unresolvedClassifications.length ? data.unresolvedClassifications.join(", ") : "none"}</KV>
          <KV label="Unresolved spine layers">{data.unresolvedSpineLayers.length ? data.unresolvedSpineLayers.join(", ") : "none"}</KV>
          <KV label="Unresolved dependency edges">
            {data.unresolvedEdges.length ? data.unresolvedEdges.join(", ") : "none"}
          </KV>
          <KV label="Dangling declarations">{data.danglingClassifications.length ? data.danglingClassifications.join(", ") : "none"}</KV>
          <KV label="Finer-grained declarations">{String(data.finerGrainedCount)}</KV>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Unresolved is a typed state, not a default. Nothing here is treated as class A, B, C, D or E until it is
          established by a governed declaration.
        </p>
      </HtcCard>

      <HtcCard>
        <h2 className="text-sm font-semibold">Modules ({data.subsystems.length})</h2>
        <div className="mt-3 space-y-2">
          {data.subsystems.map((s) => (
            <Row key={s.path} s={s} unresolved={data.unresolvedMarker} />
          ))}
        </div>
      </HtcCard>

      <HtcCard>
        <h2 className="text-sm font-semibold">Boundary crossings</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Declared product boundary edges, and every derived import edge that crosses a class boundary.
        </p>
        <div className="mt-2 space-y-1 text-sm">
          {data.boundaryEdges.map((e) => (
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
            Derived class crossings ({data.classCrossings.length})
          </h3>
          {data.classCrossings.map((c) => (
            <div key={`${c.from}-${c.to}`} className="font-mono text-xs text-muted-foreground">
              {c.from} [{c.fromClass}] → {c.to} [{c.toClass}] ×{c.occurrences}
            </div>
          ))}
        </div>
      </HtcCard>

      <HtcCard>
        <h2 className="text-sm font-semibold">Must never cross</h2>
        <ul className="mt-2 space-y-1 text-sm">
          {data.mustNeverCross.map((m) => (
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
          {data.noClaims.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </HtcCard>
    </main>
  );
}
