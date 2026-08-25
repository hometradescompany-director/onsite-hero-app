// Software Hub — first-load registry explorer.
import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Filter, Search, X } from "lucide-react";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Chip } from "@/components/software/primitives";
import { cn } from "@/lib/utils";
import {
  SOFTWARE_SEARCH_INDEX,
  type SoftwareSearchCategory,
} from "@/modules/software/search";

const CATEGORIES: SoftwareSearchCategory[] = [
  "Products",
  "Repositories",
  "Modules",
  "Dependencies",
  "Environments",
  "Deployments",
  "Decisions",
  "Constraints",
  "Events",
  "Observations",
  "Agents",
  "Changes",
  "Questions",
];

export function SoftwareRegistrySearch() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<SoftwareSearchCategory | "All">("All");

  const normalized = query.trim().toLowerCase();
  const results = useMemo(() => {
    return SOFTWARE_SEARCH_INDEX.filter((entry) => {
      const categoryMatches = category === "All" || entry.category === category;
      const queryMatches = normalized.length === 0 || entry.searchText.includes(normalized);
      return categoryMatches && queryMatches;
    });
  }, [category, normalized]);

  const activeFilterCount = (category === "All" ? 0 : 1) + (normalized ? 1 : 0);

  return (
    <section className="space-y-3">
      <SectionHeader
        eyebrow="Registry explorer"
        title="Find any declared software object"
        right={
          <span className="text-[10px] font-medium text-muted-foreground">
            {results.length}/{SOFTWARE_SEARCH_INDEX.length}
          </span>
        }
      />

      <HtcCard variant="glass" className="p-3.5 space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by name, category, tag, purpose, state or evidence…"
            className="h-11 rounded-xl border-border/60 bg-background/50 pl-9 pr-10 text-[13px]"
            aria-label="Search Software Hub registry"
          />
          {query ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setQuery("")}
              className="absolute right-1.5 top-1/2 h-8 w-8 -translate-y-1/2 rounded-lg"
              aria-label="Clear Software Hub search"
            >
              <X className="h-4 w-4" />
            </Button>
          ) : null}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <Filter className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <Button
            type="button"
            variant={category === "All" ? "default" : "outline"}
            size="sm"
            onClick={() => setCategory("All")}
            className="h-8 shrink-0 rounded-lg px-3 text-[11px]"
          >
            All
          </Button>
          {CATEGORIES.map((name) => (
            <Button
              key={name}
              type="button"
              variant={category === name ? "default" : "outline"}
              size="sm"
              onClick={() => setCategory(name)}
              className="h-8 shrink-0 rounded-lg px-3 text-[11px]"
            >
              {name}
            </Button>
          ))}
        </div>

        {activeFilterCount ? (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/30 px-3 py-2">
            <p className="text-[11px] text-muted-foreground">
              {activeFilterCount} active filter{activeFilterCount === 1 ? "" : "s"}
            </p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setCategory("All");
                setQuery("");
              }}
              className="h-7 rounded-lg px-2 text-[11px]"
            >
              Reset
            </Button>
          </div>
        ) : null}
      </HtcCard>

      {results.length ? (
        <div className="grid gap-2 md:grid-cols-2">
          {results.map((entry) => (
            <Link key={`${entry.category}:${entry.id}`} to={entry.href}>
              <HtcCard variant="quiet" interactive className="h-full p-3.5">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold leading-snug text-foreground">{entry.name}</p>
                    <p className="mt-0.5 break-all font-mono text-[9.5px] text-muted-foreground">{entry.id}</p>
                  </div>
                  <Chip>{entry.category}</Chip>
                </div>
                <p className="mt-2 line-clamp-3 text-[11.5px] leading-snug text-muted-foreground">
                  {entry.summary}
                </p>
                <div className="mt-3 flex flex-wrap gap-1">
                  {entry.tags.slice(0, 5).map((tag) => (
                    <Chip
                      key={tag}
                      className={cn(
                        tag === category.toString().toLowerCase()
                          ? "border-primary/40 bg-primary/10 text-primary"
                          : undefined,
                      )}
                    >
                      {tag}
                    </Chip>
                  ))}
                </div>
              </HtcCard>
            </Link>
          ))}
        </div>
      ) : (
        <HtcCard variant="quiet" className="p-5 text-center">
          <p className="text-sm font-semibold">No registry entries found</p>
          <p className="mt-1 text-[12px] text-muted-foreground">
            Try a product name, repository, module, category, lifecycle state, tag or evidence phrase.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setCategory("All");
              setQuery("");
            }}
            className="mt-3 rounded-lg"
          >
            Clear filters
          </Button>
        </HtcCard>
      )}
    </section>
  );
}
