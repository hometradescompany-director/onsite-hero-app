// Local, per-browser history of System Architect example runs so they can be re-opened.
export type DiagnosticsRun = {
  id: string;
  text: string;
  ranAt: number;
  topSkill: string | null;
  score: number;
  invariants: number;
  questions: number;
};

const STORAGE_KEY = "atlas.skill-diagnostics.runs.v1";
export const MAX_RUNS = 5;

function isRun(value: unknown): value is DiagnosticsRun {
  const r = value as DiagnosticsRun | null;
  return !!r && typeof r.id === "string" && typeof r.text === "string" && typeof r.ranAt === "number";
}

export function loadRuns(): DiagnosticsRun[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isRun).slice(0, MAX_RUNS);
  } catch {
    return [];
  }
}

function persist(runs: DiagnosticsRun[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(runs));
  } catch {
    /* storage unavailable — history is best-effort */
  }
}

/** Prepend a run, de-duplicating by request text, keeping only the most recent MAX_RUNS. */
export function recordRun(existing: DiagnosticsRun[], run: Omit<DiagnosticsRun, "id" | "ranAt">): DiagnosticsRun[] {
  const trimmed = run.text.trim();
  if (!trimmed) return existing;
  const entry: DiagnosticsRun = {
    ...run,
    text: trimmed,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    ranAt: Date.now(),
  };
  const next = [entry, ...existing.filter((r) => r.text !== trimmed)].slice(0, MAX_RUNS);
  persist(next);
  return next;
}

export function clearRuns(): DiagnosticsRun[] {
  persist([]);
  return [];
}
