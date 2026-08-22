// Software Hub — shared presentation primitives.
//
// These exist so that "unknown" is rendered consistently everywhere and never
// disappears, and so health never collapses into one badge.
import type { ReactNode } from "react";
import { HelpCircle, FlaskConical } from "lucide-react";
import { HtcCard } from "@/components/htc";
import { cn } from "@/lib/utils";
import type {
  AbsenceKind,
  Field,
  HealthLevel,
  HealthProfile,
  ProvenanceConfidence,
} from "@/modules/software/types";

const ABSENCE_LABEL: Record<AbsenceKind, string> = {
  "never-existed": "never existed",
  "cannot-locate": "cannot locate",
  "not-yet-declared": "not yet declared",
  superseded: "superseded",
  "provenance-lost": "provenance lost",
  "status-unknown": "status unknown",
};

export const CONFIDENCE_TONE: Record<ProvenanceConfidence, string> = {
  declared: "text-sky-400 border-sky-500/30 bg-sky-500/10",
  observed: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
  inferred: "text-amber-400 border-amber-500/30 bg-amber-500/10",
  mocked: "text-fuchsia-400 border-fuchsia-500/30 bg-fuchsia-500/10",
};

export function Chip({
  children,
  className,
  title,
}: {
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center gap-1 text-[9.5px] uppercase tracking-wider px-1.5 py-0.5 rounded-md border border-border/60 bg-muted/40 text-muted-foreground",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Renders a known value with its provenance, or an explicit unknown state. */
export function FieldValue<T>({
  field,
  render,
}: {
  field: Field<T>;
  render?: (v: T) => ReactNode;
}) {
  if (field.kind === "unknown") {
    return (
      <span className="inline-flex flex-col gap-0.5">
        <span className="inline-flex items-center gap-1 text-[12px] font-medium text-amber-400/90">
          <HelpCircle className="h-3 w-3" />
          Unknown
          <span className="text-[9.5px] uppercase tracking-wider text-muted-foreground">
            {ABSENCE_LABEL[field.absence]}
          </span>
        </span>
        {field.question && (
          <span className="text-[10.5px] leading-snug text-muted-foreground italic">
            {field.question}
          </span>
        )}
      </span>
    );
  }
  const v = field.value;
  return (
    <span className="inline-flex flex-col gap-0.5">
      <span className="text-[12.5px] text-foreground/90">
        {render ? render(v) : Array.isArray(v) ? v.join(", ") : String(v)}
      </span>
      <span
        className={cn(
          "self-start text-[9px] uppercase tracking-wider px-1 py-px rounded border",
          CONFIDENCE_TONE[field.provenance.confidence],
        )}
        title={field.provenance.source}
      >
        {field.provenance.confidence}
      </span>
    </span>
  );
}

export function KV({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-[9.5px] uppercase tracking-[0.16em] text-muted-foreground/70">{label}</p>
      <div className="mt-0.5">{children}</div>
    </div>
  );
}

const HEALTH_TONE: Record<HealthLevel, string> = {
  strong: "bg-emerald-500/70",
  fair: "bg-sky-500/60",
  strained: "bg-amber-500/70",
  unknown: "bg-muted-foreground/25",
};

const HEALTH_ORDER: HealthLevel[] = ["strong", "fair", "strained", "unknown"];

/** Multi-dimensional health. Never reduced to one badge. */
export function HealthGrid({ profile, compact }: { profile: HealthProfile; compact?: boolean }) {
  const entries = Object.entries(profile) as [string, HealthLevel][];
  if (!entries.length) {
    return <p className="text-[11px] text-muted-foreground italic">No health dimensions declared.</p>;
  }
  if (compact) {
    return (
      <div className="flex items-center gap-0.5">
        {entries.map(([dim, level]) => (
          <span
            key={dim}
            title={`${dim}: ${level}`}
            className={cn("h-1.5 w-3 rounded-full", HEALTH_TONE[level])}
          />
        ))}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
      {entries
        .slice()
        .sort((a, b) => HEALTH_ORDER.indexOf(a[1]) - HEALTH_ORDER.indexOf(b[1]))
        .map(([dim, level]) => (
          <div key={dim} className="flex items-center gap-2 min-w-0">
            <span className={cn("h-1.5 w-6 shrink-0 rounded-full", HEALTH_TONE[level])} />
            <span className="text-[11px] text-muted-foreground truncate">{dim.replace(/-/g, " ")}</span>
            <span className="ml-auto text-[10px] text-foreground/70">{level}</span>
          </div>
        ))}
    </div>
  );
}

export function MockedBadge({ note }: { note?: string }) {
  return (
    <Chip className="border-fuchsia-500/30 bg-fuchsia-500/10 text-fuchsia-400" title={note}>
      <FlaskConical className="h-2.5 w-2.5" /> mocked
    </Chip>
  );
}

/** Restrained Next Pressure block: what would most efficiently prove us wrong. */
export function NextPressure({
  items,
}: {
  items: { id: string; assumption: string; probe: string; wouldFalsifyBy: string }[];
}) {
  return (
    <section>
      <p className="px-1 text-[9.5px] uppercase tracking-[0.22em] text-muted-foreground/70">
        Next pressure
      </p>
      <p className="px-1 mt-1 mb-2.5 text-[11.5px] text-muted-foreground">
        What would most efficiently show that this part of the model is wrong.
      </p>
      <div className="space-y-2">
        {items.map((p) => (
          <HtcCard key={p.id} variant="quiet" className="p-3.5">
            <p className="text-[12.5px] font-medium leading-snug">{p.assumption}</p>
            <p className="mt-1.5 text-[11.5px] text-muted-foreground leading-snug">
              <span className="text-foreground/70">Probe:</span> {p.probe}
            </p>
            <p className="mt-1 text-[11.5px] text-muted-foreground leading-snug">
              <span className="text-foreground/70">Falsified by:</span> {p.wouldFalsifyBy}
            </p>
          </HtcCard>
        ))}
      </div>
    </section>
  );
}
