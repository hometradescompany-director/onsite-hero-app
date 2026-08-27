import { useState } from "react";
import {
  Eye,
  X,
  CircleHelp,
  Lightbulb,
  Radio,
  Lock,
  Unlock,
  ShieldCheck,
  FlaskConical,
  ChevronDown,
} from "lucide-react";
import { useEyesProjection } from "@/modules/eyes/ui/useEyesProjection";
import { STANDING_EXPLANATION, STANDING_LABEL, type EyesStanding } from "@/modules/eyes/contracts/standing";
import { LENS_BY_ID } from "@/modules/eyes/lenses";
import { formatDuration } from "@/modules/eyes/maturity";
import { cn } from "@/lib/utils";

type Panel = "knows" | "unknowns" | "proposals" | "sources";

const PANELS: Array<{ id: Panel; label: string; icon: typeof Eye }> = [
  { id: "knows", label: "Knows", icon: Eye },
  { id: "unknowns", label: "Doesn't", icon: CircleHelp },
  { id: "proposals", label: "Ideas", icon: Lightbulb },
  { id: "sources", label: "Sources", icon: Radio },
];

const STANDING_TONE: Record<EyesStanding, string> = {
  observed: "text-emerald-400 border-emerald-400/30 bg-emerald-400/10",
  derived: "text-sky-400 border-sky-400/30 bg-sky-400/10",
  asserted: "text-amber-400 border-amber-400/30 bg-amber-400/10",
  inferred: "text-violet-400 border-violet-400/30 bg-violet-400/10",
  unknown: "text-muted-foreground border-border/60 bg-muted/30",
};

function StandingChip({ standing }: { standing: string }) {
  const key = (standing as EyesStanding) in STANDING_TONE ? (standing as EyesStanding) : "unknown";
  return (
    <span
      title={STANDING_EXPLANATION[key]}
      className={cn(
        "shrink-0 rounded-md border px-1.5 py-0.5 text-[9px] font-mono uppercase tracking-wide",
        STANDING_TONE[key],
      )}
    >
      {STANDING_LABEL[key]}
    </span>
  );
}

export function Chippy() {
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState<Panel>("knows");
  const { data, isLoading } = useEyesProjection(open ? "requested" : "unsolicited");

  const locked = data?.recommendations.filter((r) => r.gate.state === "locked").length ?? 0;
  const eligible = data?.recommendations.filter((r) => r.gate.state === "eligible").length ?? 0;

  return (
    <>
      {/* Chippy — the ambient observer. Watches, never touches. */}
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? "Close Chippy" : "Open Chippy — what Eyes has observed"}
        className="fixed bottom-40 right-4 z-40 h-12 w-12 rounded-full glass-strong grid place-items-center text-sky-300 hover:text-sky-100 hover:border-sky-400/60 transition-all shadow-glow active:scale-95"
      >
        <Eye className={cn("h-5 w-5", !open && "animate-pulse")} />
        {eligible > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 grid place-items-center rounded-full bg-sky-400 text-[9px] font-bold text-background">
            {eligible}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-x-2 bottom-24 z-50 max-w-md mx-auto rounded-2xl glass-strong border border-border/60 shadow-glow overflow-hidden">
          <header className="flex items-start gap-2 px-3 pt-3 pb-2 border-b border-border/50">
            <div className="grid place-items-center h-8 w-8 rounded-xl bg-sky-400/15 text-sky-300 shrink-0">
              <Eye className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold leading-tight">Chippy</p>
              <p className="text-[10px] text-muted-foreground leading-tight">
                Eyes · observation only. Chippy never changes anything.
              </p>
            </div>
            <button
              onClick={() => setOpen(false)}
              aria-label="Close Chippy"
              className="grid place-items-center h-8 w-8 rounded-lg glass text-muted-foreground hover:text-foreground shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          {data?.allSynthetic && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-400/10 border-b border-amber-400/20 text-[10px] text-amber-300">
              <FlaskConical className="h-3 w-3 shrink-0" />
              <span>Demo evidence. Nothing shown here happened.</span>
            </div>
          )}

          <nav className="grid grid-cols-4 border-b border-border/50">
            {PANELS.map((p) => {
              const Icon = p.icon;
              const active = panel === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => setPanel(p.id)}
                  className={cn(
                    "flex flex-col items-center gap-0.5 py-2 text-[9px] uppercase tracking-wide transition-colors",
                    active ? "text-sky-300 bg-sky-400/10" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {p.label}
                </button>
              );
            })}
          </nav>

          <div className="max-h-[52vh] overflow-y-auto px-3 py-3 space-y-2">
            {isLoading && <p className="text-[11px] text-muted-foreground">Reading what it can see…</p>}

            {data && panel === "knows" && (
              <>
                <p className="text-[10px] text-muted-foreground">
                  {data.knows.length} statement(s) from {data.observations.length} observations. Every
                  one points back at the evidence underneath it.
                </p>
                {data.knows.map((k, i) => (
                  <article key={i} className="rounded-xl glass border border-border/50 p-2.5 space-y-1.5">
                    <div className="flex items-start gap-2">
                      <p className="flex-1 text-[11px] leading-snug">{k.statement}</p>
                      <StandingChip standing={k.standing} />
                    </div>
                    <p className="text-[9px] text-muted-foreground">
                      {LENS_BY_ID.get(k.lens as never)?.name ?? k.lens} · {k.evidenceCount} observation(s) ·{" "}
                      {k.standingExplanation}
                    </p>
                  </article>
                ))}
              </>
            )}

            {data && panel === "unknowns" && (
              <>
                <p className="text-[10px] text-muted-foreground">
                  Absence is typed, never silent. These are the gaps Eyes knows it has.
                </p>
                {data.doesNotKnow.map((u, i) => (
                  <article key={i} className="rounded-xl glass border border-border/50 p-2.5 space-y-1">
                    <div className="flex items-start gap-2">
                      <p className="flex-1 text-[11px] font-medium leading-snug">{u.field}</p>
                      <span className="shrink-0 rounded-md border border-border/60 bg-muted/30 px-1.5 py-0.5 text-[9px] font-mono">
                        {u.absence}
                      </span>
                    </div>
                    {u.note && <p className="text-[10px] text-muted-foreground">{u.note}</p>}
                    <p className="text-[9px] text-sky-300/80">Would enable: {u.wouldEnable}</p>
                  </article>
                ))}
                {data.refused.length > 0 && (
                  <article className="rounded-xl border border-emerald-400/30 bg-emerald-400/5 p-2.5">
                    <p className="flex items-center gap-1.5 text-[10px] font-medium text-emerald-300">
                      <ShieldCheck className="h-3 w-3" /> {data.refused.length} observation(s) refused
                    </p>
                    <p className="text-[10px] text-muted-foreground mt-1">
                      They carried personal data. Eyes refused them rather than quietly stripping the
                      fields — the refusal is itself part of the record.
                    </p>
                  </article>
                )}
              </>
            )}

            {data && panel === "proposals" && (
              <>
                <div className="rounded-xl border border-border/50 bg-muted/20 p-2.5 space-y-1">
                  <p className="flex items-center gap-1.5 text-[10px] font-medium">
                    {eligible > 0 ? <Unlock className="h-3 w-3 text-sky-300" /> : <Lock className="h-3 w-3" />}
                    Double-down rule · {eligible} open, {locked} held back
                  </p>
                  <p className="text-[10px] text-muted-foreground">{data.sufficiency.reason}</p>
                  {data.sufficiency.timeToSufficiencyMs !== null && (
                    <p className="text-[9px] font-mono text-muted-foreground">
                      T = {formatDuration(data.sufficiency.timeToSufficiencyMs)} · unlocks at 2T
                    </p>
                  )}
                </div>
                {data.recommendations.map((r) => (
                  <details key={r.id} className="rounded-xl glass border border-border/50 p-2.5 group">
                    <summary className="flex items-start gap-2 cursor-pointer list-none">
                      {r.gate.state === "locked" ? (
                        <Lock className="h-3 w-3 mt-0.5 shrink-0 text-muted-foreground" />
                      ) : (
                        <Unlock className="h-3 w-3 mt-0.5 shrink-0 text-sky-300" />
                      )}
                      <span className="flex-1 text-[11px] font-medium leading-snug">{r.title}</span>
                      <StandingChip standing={r.standing} />
                      <ChevronDown className="h-3 w-3 mt-0.5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                    </summary>
                    <div className="mt-2 space-y-1.5 border-t border-border/40 pt-2">
                      <p className="text-[10px] leading-snug">{r.proposal}</p>
                      <p className="text-[10px] text-amber-300/90">{r.gate.reason}</p>
                      <p className="text-[10px] text-muted-foreground">{r.evidenceSummary}</p>
                      <p className="text-[10px] text-muted-foreground">
                        <span className="text-foreground/80">Wrong if:</span> {r.falsifiedBy}
                      </p>
                      <ul className="space-y-0.5">
                        {r.alternatives.map((a, i) => (
                          <li key={i} className="text-[10px] text-muted-foreground">
                            · {a.option} — {a.tradeoff}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </details>
                ))}
              </>
            )}

            {data && panel === "sources" && (
              <>
                {data.adapters.map((a) => (
                  <article key={a.adapterId} className="rounded-xl glass border border-border/50 p-2.5 space-y-1">
                    <div className="flex items-start gap-2">
                      <p className="flex-1 text-[11px] font-medium leading-snug">{a.name}</p>
                      <span className="shrink-0 rounded-md border border-border/60 bg-muted/30 px-1.5 py-0.5 text-[9px] font-mono">
                        {a.freshness.state}
                      </span>
                    </div>
                    <p className="text-[10px] text-muted-foreground">
                      {a.method.replace(/_/g, " ")} · {a.observationCount} observations · read-only
                    </p>
                    <p className="text-[10px] text-muted-foreground">{a.authorisation}</p>
                    <p className="text-[9px] text-muted-foreground/80">
                      Never collected: {a.notCollected.join(", ")}
                    </p>
                    {a.limitations.map((l, i) => (
                      <p key={i} className="text-[9px] text-amber-300/70">Limitation: {l}</p>
                    ))}
                    {a.error && <p className="text-[10px] text-destructive">{a.error}</p>}
                  </article>
                ))}
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
