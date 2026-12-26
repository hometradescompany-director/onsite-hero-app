// Solitaire of Sol — a playable screen over the existing Alice Solitaire Chamber.
// The rules, the automated player, run limits and receipts all live in
// src/modules/alice-solitaire; this file only draws them and keeps the seed.
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { pageHead } from "@/lib/site";
import {
  cardName, encodeMove, foundationCount, isRed, isWon, rankOf, replay, suitOf, tryMove,
  type Card, type Move,
} from "@/modules/alice-solitaire/engine";
import { nextAutoMove } from "@/modules/alice-solitaire/player";
import {
  advanceRun, createRun, parseRunLimits, restoreRun, runFacts, setRunStatus, type ChamberRun,
} from "@/modules/alice-solitaire/run";
import {
  ChamberLedger, LocalWitnessStore, runRelationships, type ChamberEvent,
} from "@/modules/alice-solitaire/receipts";
import { SOL_DEDICATION, SOL_TITLE } from "@/modules/alice-solitaire/sol";

export const Route = createFileRoute("/_app/more/solitaire")({
  head: () => pageHead(SOL_TITLE, "Play Klondike, watch the automated player, and run bounded sets of games with receipts."),
  component: SolitairePage,
});

const GAME_KEY = "alice-solitaire:game:v1";
const RUN_KEY = "alice-solitaire:run:v1";
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const SUITS = ["♠", "♥", "♦", "♣"];
const label = (c: Card) => `${RANKS[rankOf(c)] ?? "?"}${SUITS[suitOf(c)] ?? "?"}`;

type Pick =
  | { src: "waste" }
  | { src: "tableau"; pile: number; index: number }
  | { src: "foundation"; suit: number };

const btn = "py-2 px-3 rounded-xl border border-border text-xs font-semibold disabled:opacity-50";
const primary = "py-2 px-3 rounded-xl gradient-primary text-primary-foreground text-xs font-semibold disabled:opacity-50";

function Face({ card, picked, onClick, stacked }: { card: Card; picked: boolean; onClick: () => void; stacked: boolean }) {
  return (
    <button
      type="button"
      aria-label={cardName(card)}
      aria-pressed={picked}
      onClick={onClick}
      className={`block w-full h-14 rounded-md border bg-card text-left px-1 pt-0.5 text-[13px] font-semibold leading-none ${
        isRed(card) ? "text-destructive" : "text-foreground"
      } ${picked ? "border-primary ring-2 ring-primary" : "border-border"} ${stacked ? "-mt-9" : ""}`}
    >
      {label(card)}
    </button>
  );
}

function SolitairePage() {
  const [seed, setSeed] = useState("sol-1");
  const [log, setLog] = useState<string[]>([]);
  const [pick, setPick] = useState<Pick | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [alice, setAlice] = useState(false);
  const [loaded, setLoaded] = useState(false);

  // Saved game: read after mount so the server and the browser draw the same first screen.
  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(window.localStorage.getItem(GAME_KEY) ?? "null");
      const s = saved as { seed?: unknown; log?: unknown } | null;
      if (s && typeof s.seed === "string" && Array.isArray(s.log) && s.log.every((m) => typeof m === "string")) {
        replay(s.seed, s.log as string[]); // throws if the saved moves are not legal
        setSeed(s.seed);
        setLog(s.log as string[]);
      }
    } catch {
      setNote("The saved game could not be read, so a fresh deal is shown.");
    }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(GAME_KEY, JSON.stringify({ seed, log }));
    } catch {
      setNote("This game cannot be saved on this device.");
    }
  }, [loaded, seed, log]);

  const state = useMemo(() => replay(seed, log), [seed, log]);
  const won = isWon(state);

  const play = (move: Move) => {
    setPick(null);
    if (!tryMove(state, move)) {
      setNote("That move is not allowed.");
      return false;
    }
    setNote(null);
    setLog((l) => [...l, encodeMove(move)]);
    return true;
  };
  const toTableau = (to: number) => {
    if (!pick) return;
    if (pick.src === "waste") play({ kind: "waste-to-tableau", to });
    else if (pick.src === "foundation") play({ kind: "foundation-to-tableau", suit: pick.suit, to });
    else if (pick.pile !== to) {
      const up = state.tableau[pick.pile]?.up.length ?? 0;
      play({ kind: "tableau-to-tableau", from: pick.pile, to, count: up - pick.index });
    } else setPick(null);
  };
  const toFoundation = (suit: number) => {
    if (!pick) {
      if ((state.foundations[suit] ?? 0) > 0) setPick({ src: "foundation", suit });
      return;
    }
    if (pick.src === "waste") play({ kind: "waste-to-foundation" });
    else if (pick.src === "tableau") play({ kind: "tableau-to-foundation", from: pick.pile });
    else setPick(null);
  };
  const tapTableau = (pile: number, index: number) => {
    const same = pick?.src === "tableau" && pick.pile === pile;
    if (pick && !same) return toTableau(pile);
    if (same && pick.index === index) return void play({ kind: "tableau-to-foundation", from: pile }); // second tap sends it up
    setPick({ src: "tableau", pile, index });
  };
  const reset = (nextSeed: string) => {
    setAlice(false); setPick(null); setNote(null); setSeed(nextSeed); setLog([]);
  };

  // The automated player: one move per tick, only while this tab is visible.
  useEffect(() => {
    if (!alice) return;
    const t = window.setInterval(() => {
      if (document.hidden) return;
      const move = nextAutoMove(state, log);
      if (!move) {
        setAlice(false);
        setNote(isWon(state) ? null : "The automated player has no move it is willing to make.");
        return;
      }
      setLog((l) => [...l, encodeMove(move)]);
    }, 300);
    return () => window.clearInterval(t);
  }, [alice, state, log]);

  const wasteTop = state.waste.at(-1);

  return (
    <div>
      <PageHeader title={SOL_TITLE} subtitle="Klondike · one card drawn at a time" back="/more" />
      <div className="px-3 pt-4 pb-24 space-y-4">
        <div className="flex flex-wrap gap-2">
          <button className={btn} onClick={() => reset(`sol-${Date.now().toString(36)}`)}>New deal</button>
          <button className={btn} onClick={() => reset(seed)} disabled={!log.length}>Replay this deal</button>
          <button className={btn} onClick={() => { setAlice(false); setPick(null); setLog((l) => l.slice(0, -1)); }} disabled={!log.length}>Undo</button>
          <button className={primary} onClick={() => setAlice((a) => !a)} disabled={won} data-testid="alice-toggle">
            {alice ? "Pause Alice" : "Let Alice play"}
          </button>
        </div>
        <p className="text-[11px] text-muted-foreground" data-testid="solitaire-status">
          Deal {seed} · {log.length} moves · {foundationCount(state)} of 52 home{won ? " · Solved" : ""}
        </p>
        {note ? <p role="status" className="text-xs text-destructive">{note}</p> : null}

        <div className="grid grid-cols-7 gap-1" data-testid="solitaire-top">
          <button
            type="button"
            aria-label={state.stock.length ? `Draw a card, ${state.stock.length} left` : "Turn the pile over"}
            onClick={() => play({ kind: state.stock.length ? "draw" : "recycle" })}
            className="h-14 rounded-md border border-border bg-primary/20 text-[11px] font-semibold"
          >
            {state.stock.length || "↺"}
          </button>
          {wasteTop !== undefined ? (
            <Face card={wasteTop} stacked={false} picked={pick?.src === "waste"}
              onClick={() => (pick?.src === "waste" ? void play({ kind: "waste-to-foundation" }) : setPick({ src: "waste" }))} />
          ) : <div className="h-14 rounded-md border border-dashed border-border" />}
          <div />
          {state.foundations.map((count, suit) => {
            const picked = pick?.src === "foundation" && pick.suit === suit;
            return count > 0 ? (
              <Face key={suit} card={suit * 13 + count - 1} stacked={false} picked={picked} onClick={() => toFoundation(suit)} />
            ) : (
              <button key={suit} type="button" aria-label={`Empty home pile ${suit + 1}`} onClick={() => toFoundation(suit)}
                className="h-14 rounded-md border border-dashed border-border text-muted-foreground text-sm">
                {SUITS[suit]}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-7 gap-1 items-start min-h-64" data-testid="solitaire-tableau">
          {state.tableau.map((pile, p) => (
            <div key={p}>
              {!pile.down.length && !pile.up.length ? (
                <button type="button" aria-label={`Empty column ${p + 1}`} onClick={() => toTableau(p)}
                  className="block w-full h-14 rounded-md border border-dashed border-border" />
              ) : null}
              {pile.down.map((c, i) => (
                <div key={c} aria-hidden className={`h-14 rounded-md border border-border bg-primary/20 ${i ? "-mt-12" : ""}`} />
              ))}
              {pile.up.map((c, i) => (
                <Face key={c} card={c} stacked={i > 0 || pile.down.length > 0}
                  picked={pick?.src === "tableau" && pick.pile === p && i >= pick.index}
                  onClick={() => tapTableau(p, i)} />
              ))}
            </div>
          ))}
        </div>
        <p className="text-[11px] text-muted-foreground">
          Tap a card, then tap where it should go. Tap a picked card again to send it home.
          Alice here is a fixed set of rules that plays the same way every time; it does not learn.
        </p>

        <ChamberRunPanel />

        <details className="surface rounded-2xl p-4 border border-border text-xs text-muted-foreground">
          <summary className="text-sm font-semibold text-foreground">About this deck</summary>
          <p className="mt-2 whitespace-pre-line">{SOL_DEDICATION}</p>
          <p className="mt-2">The song for each card is not shown: no list of 52 songs has been supplied yet.</p>
        </details>
      </div>
    </div>
  );
}

/** A bounded set of automated games. Starts only when asked; never resumes on its own. */
function ChamberRunPanel() {
  const [run, setRun] = useState<ChamberRun | null>(null);
  const [games, setGames] = useState("50");
  const [moves, setMoves] = useState("300");
  const [minutes, setMinutes] = useState("2");
  const [error, setError] = useState<string | null>(null);
  const [receipts, setReceipts] = useState<number | "unavailable">(0);
  const ledger = useRef<ChamberLedger | null>(null);

  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(window.localStorage.getItem(RUN_KEY) ?? "null");
      if (saved && typeof saved === "object" && typeof (saved as ChamberRun).runId === "string") setRun(restoreRun(saved as ChamberRun));
    } catch {
      setError("The saved run could not be read.");
    }
    let live = true;
    ChamberLedger.open(new LocalWitnessStore(window.localStorage))
      .then(async (l) => {
        ledger.current = l;
        const n = (await l.entries()).length;
        if (live) setReceipts(n);
      })
      .catch(() => { if (live) setReceipts("unavailable"); });
    return () => { live = false; };
  }, []);

  const save = (r: ChamberRun) => {
    setRun(r);
    try { window.localStorage.setItem(RUN_KEY, JSON.stringify(r)); } catch { setError("This run cannot be saved on this device."); }
  };
  const receipt = (event: ChamberEvent, r: ChamberRun) => {
    const l = ledger.current;
    if (!l) return;
    l.record({ event, subjectId: r.runId, facts: runFacts(r), relationships: runRelationships(r.runId) })
      .then(() => setReceipts((n) => (typeof n === "number" ? n + 1 : n)))
      .catch(() => setReceipts("unavailable"));
  };

  // Play in small steps while the tab is visible, so the screen stays responsive.
  useEffect(() => {
    if (run?.status !== "running") return;
    const started = Date.now();
    const t = window.setTimeout(() => {
      if (document.hidden) { save(setRunStatus(run, "paused", "Paused while the page was hidden.")); return; }
      const next = advanceRun(run, 5, Date.now() - started + 40);
      save(next);
      if (next.status === "completed") receipt("run.completed", next);
    }, 40);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run]);

  const start = () => {
    const limits = parseRunLimits({ maxGames: games, maxMovesPerGame: moves, maxHours: Number(minutes) / 60 });
    if ("error" in limits) { setError(limits.error); return; }
    setError(null);
    const id = crypto.randomUUID();
    const r = createRun(id, `run-${id.slice(0, 8)}`, limits, new Date().toISOString());
    save(r);
    receipt("run.started", r);
  };
  const change = (status: "paused" | "running" | "stopped", event: ChamberEvent) => {
    if (!run) return;
    const r = setRunStatus(run, status, status === "stopped" ? "Stopped by the operator." : null);
    save(r);
    receipt(event, r);
  };
  const open = run && (run.status === "running" || run.status === "paused");
  const field = "mt-1 w-full rounded-xl border border-border bg-background px-2 py-1.5 text-sm text-foreground";

  return (
    <section className="surface rounded-2xl p-4 border border-border shadow-card space-y-3" data-testid="chamber-run">
      <div className="text-sm font-semibold">Run a set of games</div>
      <p className="text-xs text-muted-foreground">
        The automated player works through a fixed number of deals and stops at the limits below.
        Results and receipts stay on this device.
      </p>
      {!open ? (
        <div className="grid grid-cols-3 gap-2 text-xs text-muted-foreground">
          <label>Games<input inputMode="numeric" className={field} value={games} onChange={(e) => setGames(e.target.value)} /></label>
          <label>Moves each<input inputMode="numeric" className={field} value={moves} onChange={(e) => setMoves(e.target.value)} /></label>
          <label>Minutes<input inputMode="decimal" className={field} value={minutes} onChange={(e) => setMinutes(e.target.value)} /></label>
        </div>
      ) : null}
      {error ? <p role="alert" className="text-xs text-destructive">{error}</p> : null}
      <div className="flex flex-wrap gap-2">
        {!open ? <button className={primary} onClick={start}>Start run</button> : null}
        {run?.status === "running" ? <button className={btn} onClick={() => change("paused", "run.paused")}>Pause</button> : null}
        {run?.status === "paused" ? <button className={primary} onClick={() => change("running", "run.resumed")}>Resume</button> : null}
        {open ? <button className={btn} onClick={() => change("stopped", "run.stopped")}>Stop</button> : null}
      </div>
      {run ? (
        <div className="text-xs space-y-1" data-testid="chamber-run-result">
          <div className="font-medium">
            {run.status} · {run.gamesPlayed} of {run.limits.maxGames} games · {run.gamesWon} solved · {run.gamesStuck} stuck
          </div>
          {run.endReason ? <div className="text-muted-foreground">{run.endReason}</div> : null}
          <div className="text-muted-foreground">Run {run.runId.slice(0, 8)} · deals {run.baseSeed}#0 onward</div>
        </div>
      ) : null}
      <p className="text-[11px] text-muted-foreground">
        {receipts === "unavailable" ? "Receipts are unavailable on this device, so this run is not being witnessed." : `${receipts} receipts held on this device.`}
      </p>
    </section>
  );
}
