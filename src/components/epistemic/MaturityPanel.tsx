// Fruit Maturity panel — architecture is the vessel, evidence is the juice.
//
// Presentational only. It reads an assessment produced by the middleware and
// never derives, retunes or softens a band. Structural completeness is shown
// beside maturity, never merged into it.
import type { ComponentType } from "react";
import { HtcCard } from "@/components/htc";
import { cn } from "@/lib/utils";
import {
  Sprout, Leaf, Apple, Citrus, Target, ShieldAlert, GitBranch, Gauge, Clock,
} from "lucide-react";
import type { MaturityAssessment, MaturityBand } from "@/modules/epistemic-middleware";

const BANDS: MaturityBand[] = ["green", "forming", "ripening", "seasoned"];

const BAND_META: Record<
  MaturityBand,
  { label: string; icon: ComponentType<{ className?: string }>; dot: string; text: string; ring: string }
> = {
  green: {
    label: "Green", icon: Sprout,
    dot: "bg-muted-foreground/50", text: "text-muted-foreground",
    ring: "border-border bg-muted/30",
  },
  forming: {
    label: "Forming", icon: Leaf,
    dot: "bg-sky-400", text: "text-sky-400",
    ring: "border-sky-500/30 bg-sky-500/10",
  },
  ripening: {
    label: "Ripening", icon: Apple,
    dot: "bg-amber-400", text: "text-amber-400",
    ring: "border-amber-500/30 bg-amber-500/10",
  },
  seasoned: {
    label: "Seasoned", icon: Citrus,
    dot: "bg-emerald-400", text: "text-emerald-400",
    ring: "border-emerald-500/30 bg-emerald-500/10",
  },
};

function Stat({
  icon: Icon, label, value, hint,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-background/40 px-3 py-2.5">
      <div className="flex items-center gap-1.5 text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        <span className="text-[10px] uppercase tracking-[0.14em] font-medium">{label}</span>
      </div>
      <p className="mt-1 text-lg font-semibold tabular-nums leading-none">{value}</p>
      {hint ? <p className="mt-1 text-[10px] text-muted-foreground/80 leading-snug">{hint}</p> : null}
    </div>
  );
}

function relative(iso: string | null): string {
  if (!iso) return "Never reviewed";
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return iso;
  const days = Math.floor((Date.now() - then) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  return months < 12 ? `${months} month${months === 1 ? "" : "s"} ago` : `${Math.floor(months / 12)}y ago`;
}

export interface MaturityPanelProps {
  /** What is being assessed, in one line. */
  title: string;
  subtitle?: string;
  assessment: MaturityAssessment;
  /** Predictions made ahead of the observations that tested them. */
  predictionsMade?: number;
  /** 0..1 from the pipeline. Never certainty. */
  confidence: number;
  /** Reported beside maturity, never merged into it. */
  structurallyComplete?: boolean;
  className?: string;
}

export function MaturityPanel({
  title, subtitle, assessment, predictionsMade, confidence, structurallyComplete, className,
}: MaturityPanelProps) {
  const meta = BAND_META[assessment.band];
  const BandIcon = meta.icon;
  const stageIndex = BANDS.indexOf(assessment.band);

  return (
    <HtcCard variant="glass" className={cn("p-4", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground/80 font-medium">
            Fruit maturity
          </p>
          <h3 className="text-[15px] font-semibold tracking-tight truncate">{title}</h3>
          {subtitle ? (
            <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{subtitle}</p>
          ) : null}
        </div>
        <span
          className={cn(
            "shrink-0 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold",
            meta.ring, meta.text,
          )}
        >
          <BandIcon className="h-3.5 w-3.5" />
          {meta.label}
        </span>
      </div>

      {/* Band ladder */}
      <div className="mt-4 grid grid-cols-4 gap-1.5" role="list" aria-label="Maturity bands">
        {BANDS.map((band, i) => {
          const reached = i <= stageIndex;
          const active = i === stageIndex;
          return (
            <div key={band} role="listitem" className="min-w-0">
              <div
                className={cn(
                  "h-1.5 rounded-full transition-colors",
                  reached ? BAND_META[band].dot : "bg-border",
                  active && "shadow-glow",
                )}
              />
              <p
                className={cn(
                  "mt-1.5 text-[10px] uppercase tracking-[0.1em] truncate",
                  active ? cn("font-semibold", BAND_META[band].text) : "text-muted-foreground/70",
                )}
              >
                {BAND_META[band].label}
              </p>
            </div>
          );
        })}
      </div>

      <p className="mt-3 text-xs text-muted-foreground leading-relaxed">{assessment.reason}</p>

      <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2">
        <Stat
          icon={Target}
          label="Predictions"
          value={predictionsMade ?? assessment.predictionsResolved}
          hint={`${assessment.predictionsResolved} resolved`}
        />
        <Stat
          icon={ShieldAlert}
          label="Failure modes"
          value={assessment.failureModesDiscovered}
          hint="Discovered in practice"
        />
        <Stat
          icon={GitBranch}
          label="Revisions"
          value={assessment.revisions}
          hint="After contact with reality"
        />
        <Stat
          icon={Gauge}
          label="Confidence"
          value={confidence.toFixed(2)}
          hint="Revisable, never certainty"
        />
        <Stat
          icon={Clock}
          label="Last reviewed"
          value={relative(assessment.lastReviewedAt)}
          hint={assessment.lastReviewedAt ?? "Audit clock running"}
        />
        <Stat
          icon={Leaf}
          label="Evidence weight"
          value={assessment.evidenceWeight}
          hint={`${assessment.observations} observations, ${assessment.contradictionsFound} contradictions`}
        />
      </div>

      {structurallyComplete !== undefined ? (
        <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground border-t border-border pt-3">
          <span className="font-semibold text-foreground">
            {structurallyComplete ? "Structurally complete" : "Structurally incomplete"}
          </span>
          {" · "}
          Structural completion is not experiential maturity. Architecture is the vessel; evidence is
          the juice.
        </p>
      ) : null}
    </HtcCard>
  );
}
