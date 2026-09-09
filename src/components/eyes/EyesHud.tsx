// Eyes HUD — the near-term wearable target as a plain 2D console.
//
// DEFERRED / PROVISIONAL prototype. It reflows between a compact glanceable
// band (what a head-up display would show) and a full panel (what a phone or
// desktop shows). No AR, no camera, no device integration — see
// mem/features/deferred-wearable-hud.md.
import { useEffect, useMemo, useState } from "react";
import {
  Glasses,
  Maximize2,
  Minimize2,
  ExternalLink,
  ShieldCheck,
  FlaskConical,
  Lock,
  CircleHelp,
  Radio,
  Eye,
  Clock,
  X,
} from "lucide-react";
import { HtcCard } from "@/components/htc/HtcCard";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useEyesProjection } from "@/modules/eyes/ui/useEyesProjection";
import { buildHudFrame, type HudDensity, type HudSourceRef } from "@/modules/eyes/hud";
import { cn } from "@/lib/utils";

const DENSITY_KEY = "atlas.eyes-hud.density.v1";

const STATE_TONE = {
  watching: "text-emerald-400 border-emerald-400/30 bg-emerald-400/10",
  thin: "text-amber-400 border-amber-400/30 bg-amber-400/10",
  blind: "text-muted-foreground border-border/60 bg-muted/30",
} as const;

/**
 * Density survives reloads so a one-handed demo stays where it was left.
 * When persist is false (fixed device previews), the fallback always wins.
 */
function usePersistedDensity(fallback: HudDensity, persist: boolean) {
  const [density, setDensity] = useState<HudDensity>(fallback);
  useEffect(() => {
    if (!persist) return;
    const stored = window.localStorage.getItem(DENSITY_KEY);
    if (stored === "compact" || stored === "full") setDensity(stored);
  }, [persist]);
  useEffect(() => {
    if (!persist) return;
    window.localStorage.setItem(DENSITY_KEY, density);
  }, [density, persist]);
  return [persist ? density : fallback, setDensity] as const;
}

function formatObservedAt(iso: string | null) {
  if (!iso) return "never";
  const delta = Date.now() - Date.parse(iso);
  if (!Number.isFinite(delta)) return iso;
  const mins = Math.round(delta / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 48) return `${hrs}h ago`;
  return `${Math.round(hrs / 24)}d ago`;
}

function SourceChip({
  source,
  onSelect,
  active,
}: {
  source: HudSourceRef;
  onSelect?: (system: string) => void;
  active?: boolean;
}) {
  const content = (
    <>
      <Radio className="h-2.5 w-2.5" />
      {source.system} · {source.kind}
    </>
  );
  const className = cn(
    "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wide",
    active
      ? "border-primary/40 bg-primary/10 text-primary"
      : "border-border/60 bg-muted/30 text-muted-foreground",
  );
  if (!onSelect) return <span className={className}>{content}</span>;
  return (
    <button
      type="button"
      className={cn(className, "hover:text-foreground transition")}
      onClick={() => onSelect(source.system)}
      aria-label={`Inspect ${source.system}`}
    >
      {content}
    </button>
  );
}

/** Two-step, human-confirmed. Atlas never follows a handoff on its own. */
function HandoffButton({ label, href }: { label: string; href: string | null }) {
  const [armed, setArmed] = useState(false);
  return (
    <Button
      size="sm"
      variant={armed ? "default" : "outline"}
      className="h-7 text-[11px]"
      onClick={() => {
        if (!armed) {
          setArmed(true);
          return;
        }
        setArmed(false);
        if (href) {
          window.open(href, "_blank", "noopener,noreferrer");
          return;
        }
        toast.info(`No deep link published by ${label}`, {
          description: "Open the record in that system directly — Atlas holds no copy of it.",
        });
      }}
    >
      <ExternalLink className="mr-1 h-3 w-3" />
      {armed ? "Confirm handoff" : "Hand off to source"}
    </Button>
  );
}

export function EyesHud({
  defaultDensity = "full",
  persistDensity = true,
}: {
  defaultDensity?: HudDensity;
  persistDensity?: boolean;
}) {
  const [density, setDensity] = usePersistedDensity(defaultDensity, persistDensity);
  const [selectedSystem, setSelectedSystem] = useState<string | null>(null);
  const { data, isLoading } = useEyesProjection("requested");
  const frame = useMemo(
    () => (data ? buildHudFrame(data, density, { selectedSystem }) : null),
    [data, density, selectedSystem],
  );

  if (isLoading || !frame) {
    return (
      <HtcCard variant="glass" className="p-4 text-[12px] text-muted-foreground">
        Reading sources…
      </HtcCard>
    );
  }

  const compact = density === "compact";

  return (
    <div className={cn("space-y-3", compact && "mx-auto max-w-sm")} data-hud-density={density}>
      {/* Heads-up status band */}
      <HtcCard variant="glass" className="p-3">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl gradient-primary text-primary-foreground">
            <Glasses className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold">{frame.status.headline}</p>
            <p className="truncate text-[11px] text-muted-foreground">
              {frame.status.observationCount} observations · {frame.status.sourceCount} sources
            </p>
          </div>
          <span
            className={cn(
              "shrink-0 rounded-md border px-1.5 py-0.5 font-mono text-[9px] uppercase",
              STATE_TONE[frame.status.state],
            )}
          >
            {frame.status.state}
          </span>
        </div>

        {/* Visible density toggle — labelled, thumb-sized, persisted */}
        <div className="mt-2 flex items-center gap-1 rounded-xl border border-border/60 bg-muted/30 p-1">
          {(["compact", "full"] as const).map((d) => (
            <Button
              key={d}
              size="sm"
              variant={density === d ? "default" : "ghost"}
              aria-pressed={density === d}
              data-testid={`hud-density-${d}`}
              className="h-8 flex-1 text-[11px] capitalize"
              onClick={() => setDensity(d)}
            >
              {d === "compact" ? (
                <Minimize2 className="mr-1 h-3.5 w-3.5" />
              ) : (
                <Maximize2 className="mr-1 h-3.5 w-3.5" />
              )}
              {d}
            </Button>
          ))}
        </div>

        {/* Provenance affordances: what is projected, and how fresh */}
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Badge variant="outline" className="gap-1 text-[9px]">
            <Eye className="h-3 w-3" /> Projection only
          </Badge>
          <Badge variant="outline" className="max-w-full gap-1 text-[9px]">
            <ExternalLink className="h-3 w-3" />
            <span className="truncate">Source handoff · {frame.projected.entityLabel}</span>
          </Badge>
          <Badge variant="outline" className="gap-1 text-[9px]">
            <Clock className="h-3 w-3" /> Last observed {formatObservedAt(frame.projected.lastObservedAt)}
          </Badge>
          {frame.status.syntheticOnly && (
            <Badge variant="outline" className="gap-1 text-[9px]">
              <FlaskConical className="h-3 w-3" /> Synthetic sources only
            </Badge>
          )}
        </div>

        {!compact && (
          <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{frame.status.detail}</p>
        )}
      </HtcCard>

      {/* Selection — inspecting one source narrows the whole HUD */}
      {frame.projected.selectedSystem && (
        <HtcCard variant="elevated" className="p-3">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <p className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">
                Inspecting
              </p>
              <p className="truncate text-[13px] font-semibold">{frame.projected.entityLabel}</p>
              <p className="truncate font-mono text-[9px] uppercase text-muted-foreground">
                {frame.projected.selectedSystem} · {frame.projected.observationCount} obs · last{" "}
                {formatObservedAt(frame.projected.lastObservedAt)}
              </p>
            </div>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 shrink-0"
              aria-label="Clear selection"
              onClick={() => setSelectedSystem(null)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          <ul className="mt-2 space-y-1.5 border-t border-border/60 pt-2">
            {frame.timeline.map((t) => (
              <li key={t.id} className="text-[11px] leading-snug">
                <span className="font-mono text-[9px] uppercase text-muted-foreground">
                  {formatObservedAt(t.observedAt)} · {t.subject} · {t.standing}
                </span>
                <p className="text-muted-foreground">{t.summary || "no facts recorded"}</p>
              </li>
            ))}
            {frame.timeline.length === 0 && (
              <li className="text-[11px] text-muted-foreground">No observations in this window.</li>
            )}
          </ul>
          {frame.projected.entityRef && (
            <div className="mt-2 flex justify-end">
              <HandoffButton
                label={frame.projected.entityLabel}
                href={frame.projected.entityRef.href}
              />
            </div>
          )}
        </HtcCard>
      )}

      {/* Context projected from the source systems */}
      <HtcCard variant="quiet" className="p-3">
        <p className="mb-2 font-mono text-[9px] uppercase tracking-widest text-muted-foreground">Context</p>
        <ul className="space-y-2">
          {frame.context.map((line) => (
            <li key={line.id} className="space-y-1">
              <p className="text-[12px] leading-snug">{line.text}</p>
              <div className="flex flex-wrap items-center gap-1">
                <span className="rounded-md border border-border/60 bg-muted/30 px-1.5 py-0.5 font-mono text-[9px] uppercase text-muted-foreground">
                  {line.standing} · {line.evidenceCount} evid
                </span>
                {line.source && (
                  <SourceChip
                    source={line.source}
                    onSelect={setSelectedSystem}
                    active={line.source.system === selectedSystem}
                  />
                )}
              </div>
            </li>
          ))}
          {frame.context.length === 0 && (
            <li className="text-[12px] text-muted-foreground">
              Nothing standing for this selection.
            </li>
          )}
        </ul>
      </HtcCard>

      {/* Current task / next action — always a human step */}
      {frame.focus && (
        <HtcCard variant="elevated" className="p-3">
          <p className="mb-1 font-mono text-[9px] uppercase tracking-widest text-muted-foreground">
            Next action
          </p>
          <p className="text-[13px] font-semibold leading-snug">{frame.focus.title}</p>
          {!compact && (
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{frame.focus.proposal}</p>
          )}
          <p className="mt-2 flex items-start gap-1.5 text-[11px] text-muted-foreground">
            {frame.focus.gate === "locked" ? (
              <Lock className="mt-0.5 h-3 w-3 shrink-0" />
            ) : (
              <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0" />
            )}
            <span>{frame.focus.nextAction}</span>
          </p>
          {!compact && (
            <p className="mt-1 text-[10px] italic text-muted-foreground">
              Falsified by: {frame.focus.falsifiedBy}
            </p>
          )}
          <div className="mt-2 flex flex-wrap gap-1">
            {frame.focus.sources.map((s) => (
              <SourceChip
                key={`${s.system}-${s.externalId}`}
                source={s}
                onSelect={setSelectedSystem}
                active={s.system === selectedSystem}
              />
            ))}
          </div>
        </HtcCard>
      )}

      {/* Blind spots — absence is displayed, never hidden */}
      {!compact && frame.blindSpots.length > 0 && (
        <HtcCard variant="quiet" className="p-3">
          <p className="mb-2 flex items-center gap-1 font-mono text-[9px] uppercase tracking-widest text-muted-foreground">
            <CircleHelp className="h-3 w-3" /> Not known
          </p>
          <ul className="space-y-1.5">
            {frame.blindSpots.map((line) => (
              <li key={line.id} className="text-[11px] leading-snug text-muted-foreground">
                {line.text}
              </li>
            ))}
          </ul>
        </HtcCard>
      )}

      {/* Source handoff */}
      <HtcCard variant="quiet" className="p-3">
        <p className="mb-2 font-mono text-[9px] uppercase tracking-widest text-muted-foreground">
          Source handoff
        </p>
        <ul className="space-y-2">
          {frame.handoffs.map((h) => (
            <li key={h.system} className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="min-w-0 flex-1 text-left"
                onClick={() => setSelectedSystem(h.system === selectedSystem ? null : h.system)}
                aria-pressed={h.system === selectedSystem}
                aria-label={`Inspect ${h.label}`}
              >
                <p
                  className={cn(
                    "truncate text-[12px] font-medium",
                    h.system === selectedSystem && "text-primary",
                  )}
                >
                  {h.label}
                </p>
                <p className="truncate font-mono text-[9px] uppercase text-muted-foreground">
                  {h.system} · {h.method} · {h.freshness} · {h.observationCount} obs
                </p>
              </button>
              <HandoffButton label={h.label} href={h.href} />
            </li>
          ))}
        </ul>
        <p className="mt-3 border-t border-border/60 pt-2 text-[10px] leading-relaxed text-muted-foreground">
          {frame.ownershipNotice}
        </p>
      </HtcCard>
    </div>
  );
}
