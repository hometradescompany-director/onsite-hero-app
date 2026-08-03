// Steward Research — question and answer console. Answers are assembled only
// from recorded claims; every citation resolves back to its stored evidence.
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { MessageCircleQuestion, Quote, ExternalLink, TriangleAlert } from "lucide-react";
import { HtcCard, SectionHeader } from "@/components/htc";
import { answerFromResearch, type ResearchAnswer } from "@/modules/steward-research";

const btnPrimary =
  "rounded-xl px-3 py-2 text-xs font-semibold bg-primary/15 text-primary border border-primary/30 hover:bg-primary/25 transition-colors disabled:opacity-40";

const BAND_STYLE: Record<string, string> = {
  high: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
  moderate: "border-amber-400/30 bg-amber-400/10 text-amber-300",
  low: "border-rose-400/30 bg-rose-400/10 text-rose-300",
  none: "border-border bg-muted/30 text-muted-foreground",
};

export interface AnswerConsoleProps {
  /** Omit to answer across every mission's accumulated research. */
  missionId?: string;
}

export function AnswerConsole({ missionId }: AnswerConsoleProps) {
  const ask = useServerFn(answerFromResearch);
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState<ResearchAnswer | null>(null);
  const [asked, setAsked] = useState("");

  const askM = useMutation({
    mutationFn: (q: string) => ask({ data: { missionId, question: q } }),
    onSuccess: (res) => setResult(res as ResearchAnswer),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not answer that"),
  });

  function submit() {
    const q = question.trim();
    if (!q) {
      toast.error("Ask a question first.");
      return;
    }
    setAsked(q);
    askM.mutate(q);
  }

  const cited = new Set(
    result ? result.citations.filter((c) => result.answer.includes(`[${c.ref}]`)).map((c) => c.ref) : [],
  );

  return (
    <section>
      <SectionHeader
        eyebrow="Interrogation"
        title="Ask the research"
        right={
          <span className="text-xs text-muted-foreground">
            {missionId ? "This mission" : "All missions"}
          </span>
        }
      />
      <HtcCard variant="glass" className="p-4 space-y-4">
        <p className="text-[11px] text-muted-foreground">
          Answers are assembled only from recorded claims and their stored citations. Where the
          research is silent, the console says so rather than filling the gap.
        </p>

        <div className="space-y-2">
          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit();
            }}
            rows={3}
            placeholder="e.g. Which water assets does the electricity network depend upon?"
            className="w-full resize-none rounded-xl border border-border bg-background/60 px-3 py-2 text-xs outline-none focus:border-primary/40"
          />
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-muted-foreground">⌘/Ctrl + Enter to ask</span>
            <button className={btnPrimary} onClick={submit} disabled={askM.isPending}>
              <MessageCircleQuestion className="mr-1 inline h-3.5 w-3.5" />
              {askM.isPending ? "Reading the record…" : "Ask"}
            </button>
          </div>
        </div>

        {askM.isPending && (
          <p className="animate-pulse text-xs text-muted-foreground">
            Retrieving claims and their evidence…
          </p>
        )}

        {result && !askM.isPending && (
          <div className="space-y-4 border-t border-border/60 pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-medium capitalize ${
                  BAND_STYLE[result.band] ?? BAND_STYLE.none
                }`}
              >
                {result.band === "none" ? "unsupported" : `${result.band} confidence`}
              </span>
              <span className="text-[10px] text-muted-foreground">
                {result.coverage.claimsCited} of {result.citations.length} retrieved claims cited ·{" "}
                {result.coverage.claimsConsidered} in the record
              </span>
              {result.coverage.uncited > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[10px] text-amber-300">
                  <TriangleAlert className="h-3 w-3" />
                  {result.coverage.uncited} retrieved claim{result.coverage.uncited === 1 ? "" : "s"} without a source
                </span>
              )}
            </div>

            {asked && <p className="text-[11px] italic text-muted-foreground">“{asked}”</p>}

            <div className="space-y-2 text-sm leading-relaxed">
              {result.answer.split(/\n{2,}/).map((para, i) => (
                <p key={i} className="whitespace-pre-wrap">{para}</p>
              ))}
            </div>

            {result.citations.length > 0 && (
              <div className="space-y-2">
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Citations</p>
                {result.citations.map((c) => (
                  <div
                    key={c.ref}
                    className={`rounded-xl border p-3 text-xs ${
                      cited.has(c.ref)
                        ? "border-primary/30 bg-primary/5"
                        : "border-border/60 bg-background/40 opacity-70"
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <span className="rounded-md border border-border px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                        {c.ref}
                      </span>
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <p className="text-foreground">{c.statement}</p>
                        <p className="text-[10px] capitalize text-muted-foreground">
                          {c.epistemicClass} · confidence {c.confidence.toFixed(2)}
                          {!cited.has(c.ref) && " · retrieved, not used"}
                        </p>
                        {c.sources.length === 0 ? (
                          <p className="text-[10px] text-amber-300">No source recorded for this claim.</p>
                        ) : (
                          c.sources.map((s) => (
                            <div key={`${c.ref}-${s.id}`} className="space-y-1">
                              <a
                                href={s.url}
                                target="_blank"
                                rel="noreferrer noopener"
                                className="inline-flex items-center gap-1 text-[10px] text-primary hover:underline"
                              >
                                <ExternalLink className="h-3 w-3" />
                                {s.publisher ?? s.title ?? s.url}
                              </a>
                              {s.excerpt && (
                                <p className="flex gap-1 text-[10px] italic text-muted-foreground">
                                  <Quote className="mt-0.5 h-3 w-3 shrink-0" />
                                  {s.excerpt}
                                </p>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {result.unknowns.length > 0 && (
              <div className="space-y-1">
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  Open unknowns bearing on this answer
                </p>
                {result.unknowns.map((u) => (
                  <p key={u.id} className="text-[11px] text-muted-foreground">
                    · {u.question}
                    {u.blocking && <span className="ml-1 text-rose-300">(blocking)</span>}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}
      </HtcCard>
    </section>
  );
}
