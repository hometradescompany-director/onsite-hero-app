import { useEffect, useMemo, useRef, useState } from "react";
import { Search, X, CornerDownLeft } from "lucide-react";
import {
  indexCosmos,
  searchCosmos,
  focusPathFor,
  KIND_SEARCH_LABEL,
  type CosmosNode,
} from "@/modules/cosmos";

const LIGHT_DOT: Record<CosmosNode["luminosity"], string> = {
  bright: "bg-success",
  lit: "bg-info",
  dim: "bg-warning",
  dark: "bg-muted-foreground",
};

interface Props {
  open: boolean;
  onClose: () => void;
  universe: CosmosNode;
  /** Jump the map: focus path + the body to select. */
  onJump: (path: CosmosNode[], node: CosmosNode) => void;
}

export function CosmosSearchPanel({ open, onClose, universe, onJump }: Props) {
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const index = useMemo(() => indexCosmos(universe), [universe]);
  const hits = useMemo(() => searchCosmos(index, query), [index, query]);

  useEffect(() => setCursor(0), [query]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    const t = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => window.clearTimeout(t);
  }, [open]);

  if (!open) return null;

  const jump = (i: number) => {
    const hit = hits[i];
    if (!hit) return;
    onJump(focusPathFor(hit), hit.node);
    onClose();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") return onClose();
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setCursor((c) => Math.min(c + 1, Math.max(hits.length - 1, 0)));
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setCursor((c) => Math.max(c - 1, 0));
    }
    if (e.key === "Enter") {
      e.preventDefault();
      jump(cursor);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-background/80 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Search Cosmos"
    >
      <button
        aria-label="Close search"
        className="absolute inset-0 cursor-default"
        onClick={onClose}
      />

      <div className="relative mx-auto mt-[8vh] flex max-h-[80vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-border surface shadow-glow">
        <div className="flex items-center gap-2 border-b border-border px-3 py-3">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Jump to a module, console, domain or registry…"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1 text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {query.trim() === "" ? (
            <p className="px-2 py-6 text-center text-xs text-muted-foreground">
              Search by name or ID — try <span className="font-mono">job</span>,{" "}
              <span className="font-mono">registry:device</span> or{" "}
              <span className="font-mono">console:operations</span>.
            </p>
          ) : hits.length === 0 ? (
            <p className="px-2 py-6 text-center text-xs text-muted-foreground">
              No body on the map matches “{query}”.
            </p>
          ) : (
            <ul className="space-y-1">
              {hits.map((hit, i) => (
                <li key={hit.node.id}>
                  <button
                    onMouseEnter={() => setCursor(i)}
                    onClick={() => jump(i)}
                    className={`flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-left transition ${
                      i === cursor ? "bg-muted" : "hover:bg-muted/60"
                    }`}
                  >
                    <span
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${LIGHT_DOT[hit.node.luminosity]}`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">
                        {hit.node.label}
                      </span>
                      <span className="block truncate text-[11px] text-muted-foreground">
                        {KIND_SEARCH_LABEL[hit.node.kind]}
                        {hit.trail ? ` · ${hit.trail}` : ""}
                      </span>
                      <span className="block truncate font-mono text-[10px] text-muted-foreground">
                        {hit.node.id}
                      </span>
                    </span>
                    {i === cursor && (
                      <CornerDownLeft className="mt-1 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
