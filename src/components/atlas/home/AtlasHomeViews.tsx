// Atlas Home — two views over ONE model.
//
// The view switch changes representation only. Both views read the same
// AtlasHomeModel object identities and the same standing values; neither
// derives, filters or upgrades truth the other does not have.
import { Link } from "@tanstack/react-router";
import { AlertTriangle, CircleDashed, Hammer, Layers, Boxes, Compass } from "lucide-react";
import {
  STANDING_LABEL,
  attentionQueue,
  attentionSplit,
  attentionSummary,
  operationalSignals,
  spatialRings,
  PILLAR_LABEL,
  PILLAR_ORDER,
  type AtlasHomeModel,
  type AtlasHomeObject,
  type AtlasStanding,
  type AttentionSource,
  type SignalTone,
} from "@/atlas/home/model";
import { rememberAtlasReturnPath } from "@/atlas/shell/return-path";
import { AtlasSpatialStage } from "./AtlasSpatialStage";
import { cn } from "@/lib/utils";

const STANDING_CLASS: Record<AtlasStanding, string> = {
  "live-registered": "text-success border-success/30 bg-success/10",
  "projected-or-derived": "text-info border-info/30 bg-info/10",
  "known-not-registered": "text-warning border-warning/30 bg-warning/10",
  unknown: "text-muted-foreground border-border/60 bg-muted/40",
};

const TONE_CLASS: Record<SignalTone, string> = {
  attention: "text-warning border-warning/30 bg-warning/10",
  unresolved: "text-muted-foreground border-border/60 bg-muted/40",
  building: "text-info border-info/30 bg-info/10",
  steady: "text-success border-success/30 bg-success/10",
};

const SOURCE_LABEL: Record<AttentionSource, string> = {
  registry: "registry",
  heartbeat: "heartbeat",
  provenance: "provenance",
  declaration: "declaration",
};

export function StandingBadge({ standing }: { standing: AtlasStanding }) {
  return (
    <span
      className={cn(
        "text-[8.5px] uppercase tracking-[0.14em] px-1.5 py-0.5 rounded border font-semibold",
        STANDING_CLASS[standing],
      )}
    >
      {STANDING_LABEL[standing]}
    </span>
  );
}

export type AtlasView = "spatial" | "operational";

/** Persist the Atlas-level context this descent started from. */
function descend(obj: AtlasHomeObject, view: AtlasView) {
  if (!obj.to) return;
  rememberAtlasReturnPath({ objectId: obj.id, label: obj.label, to: obj.to, view });
}

function ObjectCard({ obj, view }: { obj: AtlasHomeObject; view: AtlasView }) {
  const body = (
    <div
      className={cn(
        "h-full min-w-0 rounded-2xl border border-border/60 glass p-3 transition",
        obj.to && "hover:border-primary/40 hover:bg-primary/5",
      )}
      data-atlas-object={obj.id}
      data-standing={obj.standing}
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
        <p className="min-w-0 truncate text-[13px] font-semibold tracking-tight">{obj.label}</p>
        <StandingBadge standing={obj.standing} />
      </div>
      <p className="text-[11px] text-muted-foreground leading-snug mt-1 break-words">{obj.blurb}</p>
      <p className="text-[9.5px] text-muted-foreground/70 mt-2 truncate">{obj.source}</p>
      {obj.absence && <p className="text-[9.5px] text-warning/80 mt-0.5">absence: {obj.absence}</p>}
      {!obj.to && (
        <p className="text-[9.5px] text-muted-foreground/70 mt-0.5 break-words">
          No navigable surface is declared for this feature in the current Atlas registry — its
          identity and provenance are shown, but Atlas will not invent a destination.
        </p>
      )}
    </div>
  );

  return obj.to ? (
    <Link to={obj.to} className="block h-full min-w-0" onClick={() => descend(obj, view)}>
      {body}
    </Link>
  ) : (
    body
  );
}

function Ring({
  title,
  hint,
  icon: Icon,
  objects,
  view,
}: {
  title: string;
  hint: string;
  icon: typeof Layers;
  objects: AtlasHomeObject[];
  view: AtlasView;
}) {
  if (objects.length === 0) return null;
  return (
    <section className="space-y-2">
      <header className="flex items-center gap-2">
        <span className="grid place-items-center h-7 w-7 rounded-lg glass text-primary">
          <Icon className="h-3.5 w-3.5" />
        </span>
        <div>
          <h2 className="text-[12px] font-semibold tracking-tight">{title}</h2>
          <p className="text-[10px] text-muted-foreground">{hint}</p>
        </div>
      </header>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {objects.map((o) => (
          <ObjectCard key={o.id} obj={o} view={view} />
        ))}
      </div>
    </section>
  );
}

export function AtlasSpatialView({ model }: { model: AtlasHomeModel }) {
  const { hubs, domains, buildings, modules } = spatialRings(model);
  return (
    <div className="space-y-5" data-atlas-view="spatial">
      <AtlasSpatialStage model={model} />
      <Ring
        title="Hubs"
        hint="Deliberate descents. Atlas looks into a hub; it does not become one."
        icon={Hammer}
        objects={hubs}
        view="spatial"
      />
      <Ring
        title="Domains"
        hint="Declared console domains and the registries beneath them."
        icon={Layers}
        objects={domains}
        view="spatial"
      />
      <Ring
        title="Buildings"
        hint="Products and systems standing inside Atlas, registered or otherwise."
        icon={Boxes}
        objects={buildings}
        view="spatial"
      />
      {PILLAR_ORDER.map((pillar) => (
        <Ring
          key={pillar}
          title={`Modules · ${PILLAR_LABEL[pillar]}`}
          hint={
            pillar === "unresolved"
              ? "Built and observed on disk, but no owner pillar has been set for them yet."
              : "Read from the repository itself. A mounted screen means it exists, not that it is healthy."
          }
          icon={Boxes}
          objects={modules.filter((o) => (o.pillar ?? "unresolved") === pillar)}
          view="spatial"
        />
      ))}
    </div>
  );
}

export function AtlasOperationalView({ model }: { model: AtlasHomeModel }) {
  const signals = operationalSignals(model);
  const byId = new Map(model.objects.map((o) => [o.id, o]));

  return (
    <div className="space-y-3" data-atlas-view="operational">
      <p className="text-[10.5px] text-muted-foreground">
        Flattened cross-Atlas state. Every line below is read from a declared source; nothing is
        measured, sampled or estimated in this pass.
      </p>
      {signals.length === 0 && (
        <p className="text-[12px] text-muted-foreground">
          No declared signals in the current state.
        </p>
      )}
      <ul className="space-y-2">
        {signals.map((s) => {
          const obj = byId.get(s.objectId);
          return (
            <li
              key={s.id}
              className="rounded-2xl border border-border/60 glass p-3"
              data-atlas-object={s.objectId}
              data-tone={s.tone}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-[12.5px] font-semibold tracking-tight">{s.label}</p>
                <span
                  className={cn(
                    "text-[8.5px] uppercase tracking-[0.14em] px-1.5 py-0.5 rounded border font-semibold shrink-0",
                    TONE_CLASS[s.tone],
                  )}
                >
                  {s.tone}
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground leading-snug mt-1">{s.detail}</p>
              <p className="text-[9.5px] text-muted-foreground/70 mt-1.5">basis: {s.basis}</p>
              {obj?.to && (
                <Link
                  to={obj.to}
                  onClick={() => descend(obj, "operational")}
                  className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-primary mt-1.5"
                >
                  <Compass className="h-3 w-3" /> Open {obj.label}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function AtlasHomeLegend({ model }: { model: AtlasHomeModel }) {
  const counts = model.objects.reduce<Record<string, number>>((acc, o) => {
    acc[o.standing] = (acc[o.standing] ?? 0) + 1;
    return acc;
  }, {});
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {(Object.keys(STANDING_LABEL) as AtlasStanding[]).map((s) =>
        counts[s] ? (
          <span key={s} className="flex items-center gap-1">
            <StandingBadge standing={s} />
            <span className="text-[10px] text-muted-foreground">{counts[s]}</span>
          </span>
        ) : null,
      )}
      {model.signals.some((s) => s.tone === "unresolved") && (
        <span className="flex items-center gap-1 text-[10px] text-muted-foreground ml-1">
          <AlertTriangle className="h-3 w-3 text-warning" /> unresolved present
        </span>
      )}
      {model.objects.some((o) => !o.to) && (
        <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
          <CircleDashed className="h-3 w-3" /> some objects have no surface
        </span>
      )}
    </div>
  );
}

/**
 * Needs attention — triage over signals that already exist. Nothing here is
 * measured or escalated; every row states the declaration it was read from.
 * Degraded conditions and evidence gaps are counted and worded apart, so a
 * missing declaration is never presented as an outage.
 */
export function AtlasAttentionQueue({ model, view }: { model: AtlasHomeModel; view: AtlasView }) {
  const items = attentionQueue(model);
  const summary = attentionSummary(items);
  const { degraded, evidenceGaps } = attentionSplit(items);

  if (items.length === 0) {
    return (
      <section
        className="rounded-2xl border border-border/60 glass p-3"
        data-testid="atlas-attention"
      >
        <p className="text-[12px] font-semibold tracking-tight">Nothing needs attention</p>
        <p className="text-[10.5px] text-muted-foreground mt-0.5">
          No degraded condition and no outstanding evidence gap is declared in the current state.
        </p>
      </section>
    );
  }

  const headline =
    degraded.length > 0
      ? `Needs attention · ${degraded.length}`
      : `Evidence needed · ${evidenceGaps.length}`;

  return (
    <section
      className="space-y-2"
      data-testid="atlas-attention"
      data-degraded={degraded.length}
      data-evidence-gaps={evidenceGaps.length}
    >
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="grid place-items-center h-7 w-7 shrink-0 rounded-lg glass text-warning">
            <AlertTriangle className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <h2
              className="text-[12px] font-semibold tracking-tight"
              data-testid="atlas-attention-headline"
            >
              {headline}
            </h2>
            <p className="text-[10px] text-muted-foreground leading-snug">
              {degraded.length} degraded · {evidenceGaps.length} awaiting evidence. Read from
              declared state only.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1 justify-end">
          {(Object.keys(summary) as AttentionSource[]).map((s) =>
            summary[s] ? (
              <span
                key={s}
                className="text-[8.5px] uppercase tracking-[0.14em] px-1.5 py-0.5 rounded border border-border/60 text-muted-foreground"
              >
                {SOURCE_LABEL[s]} {summary[s]}
              </span>
            ) : null,
          )}
        </div>
      </header>

      <ul className="space-y-2">
        {[...degraded, ...evidenceGaps].map((item) => (
          <li
            key={item.id}
            className="rounded-2xl border border-border/60 glass p-3"
            data-atlas-attention={item.objectId}
            data-tone={item.tone}
            data-source={item.source}
            data-kind={item.kind}
          >
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 text-[12.5px] font-semibold tracking-tight break-words">
                {item.label}
              </p>
              <span
                className={cn(
                  "text-[8.5px] uppercase tracking-[0.14em] px-1.5 py-0.5 rounded border font-semibold shrink-0",
                  item.kind === "evidence-gap"
                    ? "text-muted-foreground border-border/60 bg-muted/40"
                    : TONE_CLASS[item.tone],
                )}
              >
                {item.kind === "evidence-gap" ? "evidence needed" : item.tone}
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground leading-snug mt-1 break-words">
              {item.detail}
            </p>
            {item.evidenceNeeded && (
              <p className="text-[10.5px] text-foreground/80 leading-snug mt-1 break-words">
                Needed: {item.evidenceNeeded}
              </p>
            )}
            <p className="text-[9.5px] text-muted-foreground/70 mt-1.5 break-words">
              {SOURCE_LABEL[item.source]} · basis: {item.basis}
            </p>
            <Link
              to={item.to}
              onClick={() =>
                rememberAtlasReturnPath({
                  objectId: item.objectId,
                  label: item.objectLabel,
                  to: item.to,
                  view,
                })
              }
              className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-primary mt-1.5 break-words"
            >
              <Compass className="h-3 w-3 shrink-0" /> {item.actionLabel}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
