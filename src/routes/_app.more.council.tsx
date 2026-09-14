// Council/v0 console — one table, many seats, no authority.
//
// Seats that are not connected are shown as such and never produce a reply.
// Every reply carries its adapter evidence.
import { useCallback, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { HtcCard, SectionHeader } from "@/components/htc";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  COUNCIL_INVARIANTS,
  getCouncilSeatStatus,
  runCouncilRound,
  type CouncilSeatId,
  type CouncilTurn,
  type SeatStatus,
} from "@/modules/council";

export const Route = createFileRoute("/_app/more/council")({
  head: () => ({
    meta: [
      { title: "Council — Atlas" },
      {
        name: "description",
        content:
          "A bounded advisory council: several model seats answer the same question in one shared, provenance-preserving transcript.",
      },
      { property: "og:title", content: "Council — Atlas" },
      { property: "og:description", content: "Advisory only. Membership grants no authority." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CouncilPage,
});

const STATE_STYLE: Record<string, string> = {
  connected: "border-success/30 bg-success/10 text-success",
  unavailable: "border-warning/30 bg-warning/10 text-warning",
  declared: "border-border bg-muted text-muted-foreground",
};

function StateTag({ state }: { state: string }) {
  return (
    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide ${STATE_STYLE[state] ?? STATE_STYLE.declared}`}>
      {state === "connected" ? "live" : state}
    </span>
  );
}

function CouncilPage() {
  const [statuses, setStatuses] = useState<SeatStatus[]>([]);
  const [topic, setTopic] = useState("");
  const [message, setMessage] = useState("");
  const [chosen, setChosen] = useState<Set<CouncilSeatId>>(new Set());
  const [turns, setTurns] = useState<CouncilTurn[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getCouncilSeatStatus()
      .then((s) => {
        setStatuses(s);
        setChosen(new Set(s.filter((x) => x.state === "connected").map((x) => x.seat.id)));
      })
      .catch(() => setError("Seat status could not be read."));
  }, []);

  const toggle = (id: CouncilSeatId) =>
    setChosen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const send = useCallback(
    async (round: number) => {
      setBusy(true);
      setError(null);
      const id = round === 1 ? `council-${Date.now()}` : sessionId!;
      try {
        const res = await runCouncilRound({
          data: {
            sessionId: id,
            topic: topic.trim() || "Untitled council session",
            round,
            seatIds: [...chosen],
            message: round === 1 ? message : "Respond to the transcript above. Add, disagree, or say nothing new.",
            priorTurns: round === 1 ? [] : turns,
          },
        });
        setSessionId(id);
        setTurns((prev) => (round === 1 ? res.turns : [...prev, ...res.turns]));
        setStatuses(res.statuses);
        if (round === 1) setMessage("");
      } catch (e) {
        setError(e instanceof Error ? e.message : "The council round failed.");
      } finally {
        setBusy(false);
      }
    },
    [chosen, message, sessionId, topic, turns],
  );

  const connected = statuses.filter((s) => s.state === "connected").length;

  return (
    <div className="space-y-5 pb-16">
      <PageHeader
        title="Council"
        description="Several seats answer the same question at one table. Advisory only — a seat here holds no authority over Atlas, the repository or anything outside it."
      />

      <HtcCard>
        <SectionHeader
          eyebrow={`${connected} of ${statuses.length} seats live`}
          title="Seats"
        />
        <div className="grid gap-2 sm:grid-cols-2">
          {statuses.map((s) => {
            const on = chosen.has(s.seat.id);
            return (
              <button
                key={s.seat.id}
                type="button"
                onClick={() => toggle(s.seat.id)}
                className={`rounded-lg border p-3 text-left transition ${on ? "border-primary/40 bg-primary/5" : "border-border"}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">{s.seat.label}</span>
                  <StateTag state={s.state} />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{s.seat.character}</p>
                {s.blockers.length > 0 && (
                  <p className="mt-1 text-[11px] text-muted-foreground">{s.blockers.join(" · ")}</p>
                )}
              </button>
            );
          })}
        </div>
      </HtcCard>

      <HtcCard>
        <SectionHeader eyebrow="New session" title="Put a question to the council" />
        <div className="space-y-3">
          <Input placeholder="Topic" value={topic} onChange={(e) => setTopic(e.target.value)} />
          <Textarea
            placeholder="Your message to the council"
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy || chosen.size === 0 || message.trim().length === 0} onClick={() => void send(1)}>
              {busy ? "Convening…" : "Send to council"}
            </Button>
            <Button
              variant="outline"
              disabled={busy || !sessionId || turns.length === 0}
              onClick={() => void send(2)}
            >
              Second round
            </Button>
          </div>
          {error && <p className="text-xs text-destructive">{error}</p>}
        </div>
      </HtcCard>

      {turns.length > 0 && (
        <HtcCard>
          <SectionHeader eyebrow="Shared transcript" title="Replies by seat" />
          <div className="space-y-3">
            {turns.map((t) => (
              <div key={t.id} className="rounded-lg border border-border/60 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium">
                    {t.role === "steward" ? "You" : t.seatId}
                    <span className="ml-2 text-[11px] text-muted-foreground">round {t.round}</span>
                  </span>
                  {t.role === "seat" && <StateTag state={t.bindingAtTime} />}
                </div>
                <p className="mt-1.5 whitespace-pre-wrap text-sm">{t.text || "— no reply —"}</p>
                {t.role === "seat" && (
                  <p className="mt-2 text-[11px] text-muted-foreground">
                    {t.outcome} ·{" "}
                    {t.modelAtTime.kind === "known" ? t.modelAtTime.value : `model ${t.modelAtTime.absence}`}
                    {t.evidence.length > 0 && ` · ${t.evidence.join(" · ")}`}
                    {t.latencyMs !== undefined && ` · ${t.latencyMs}ms`}
                  </p>
                )}
              </div>
            ))}
          </div>
        </HtcCard>
      )}

      <HtcCard>
        <SectionHeader eyebrow="Invariants" title="What the council cannot do" />
        <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
          {COUNCIL_INVARIANTS.map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ul>
      </HtcCard>
    </div>
  );
}
