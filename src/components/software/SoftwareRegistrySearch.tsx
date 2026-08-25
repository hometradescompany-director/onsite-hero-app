// Software Hub — first-load registry explorer with sorting, advanced filters
// and saved searches. Presentation only: nothing here mutates the registry.
import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpDown, Bookmark, BookmarkPlus, Filter, Search, SlidersHorizontal, Trash2, X } from "lucide-react";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Chip } from "@/components/software/primitives";
import { cn } from "@/lib/utils";
import {
  ALL_LICENSES,
  ALL_PLATFORMS,
  ALL_TAGS,
  EMPTY_FILTERS,
  activeFilterCount,
  applySoftwareFilters,
  SOFTWARE_SEARCH_INDEX,
  type SoftwareFilterState,
  type SoftwareSearchCategory,
  type SoftwareSortKey,
} from "@/modules/software/search";
import {
  SOFTWARE_FILTER_PRESETS,
  deleteSavedSearch,
  loadSavedSearches,
  saveSearch,
  type SavedSoftwareSearch,
} from "@/modules/software/saved-searches";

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

const SORTS: { key: SoftwareSortKey; label: string }[] = [
  { key: "relevance", label: "Registry order" },
  { key: "name", label: "Name A–Z" },
  { key: "category", label: "Category" },
  { key: "newest", label: "Newest declared" },
  { key: "oldest", label: "Oldest declared" },
];

function toggle(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((entry) => entry !== value) : [...list, value];
}

export function SoftwareRegistrySearch() {
  const [filters, setFilters] = useState<SoftwareFilterState>(EMPTY_FILTERS);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [saved, setSaved] = useState<SavedSoftwareSearch[]>([]);
  const [presetName, setPresetName] = useState("");

  useEffect(() => {
    setSaved(loadSavedSearches());
  }, []);

  const results = useMemo(() => applySoftwareFilters(filters), [filters]);
  const filterCount = activeFilterCount(filters);

  const patch = (next: Partial<SoftwareFilterState>) => setFilters((prev) => ({ ...prev, ...next }));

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
            value={filters.query}
            onChange={(event) => patch({ query: event.target.value })}
            placeholder="Search by name, category, tag, purpose, state or evidence…"
            className="h-11 rounded-xl border-border/60 bg-background/50 pl-9 pr-10 text-[13px]"
            aria-label="Search Software Hub registry"
          />
          {filters.query ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => patch({ query: "" })}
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
            variant={filters.category === "All" ? "default" : "outline"}
            size="sm"
            onClick={() => patch({ category: "All" })}
            className="h-8 shrink-0 rounded-lg px-3 text-[11px]"
          >
            All
          </Button>
          {CATEGORIES.map((name) => (
            <Button
              key={name}
              type="button"
              variant={filters.category === name ? "default" : "outline"}
              size="sm"
              onClick={() => patch({ category: name })}
              className="h-8 shrink-0 rounded-lg px-3 text-[11px]"
            >
              {name}
            </Button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground" />
            <select
              value={filters.sort}
              onChange={(event) => patch({ sort: event.target.value as SoftwareSortKey })}
              aria-label="Sort Software Hub results"
              className="h-8 rounded-lg border border-border/60 bg-background/50 px-2 text-[11px] text-foreground"
            >
              {SORTS.map((sort) => (
                <option key={sort.key} value={sort.key}>
                  {sort.label}
                </option>
              ))}
            </select>
          </div>
          <Button
            type="button"
            variant={advancedOpen ? "default" : "outline"}
            size="sm"
            onClick={() => setAdvancedOpen((open) => !open)}
            className="h-8 rounded-lg px-3 text-[11px]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" /> Advanced filters
          </Button>
          {filterCount ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setFilters(EMPTY_FILTERS)}
              className="h-8 rounded-lg px-2 text-[11px]"
            >
              Reset {filterCount}
            </Button>
          ) : null}
        </div>

        {advancedOpen ? (
          <div className="space-y-3 rounded-xl border border-border/60 bg-muted/20 p-3">
            <FacetGroup
              label="Platform (declared languages, frameworks, providers, tiers)"
              options={ALL_PLATFORMS}
              selected={filters.platforms}
              onToggle={(value) => patch({ platforms: toggle(filters.platforms, value) })}
            />
            <FacetGroup
              label="Licence"
              options={ALL_LICENSES}
              selected={filters.licenses}
              onToggle={(value) => patch({ licenses: toggle(filters.licenses, value) })}
            />
            <FacetGroup
              label="Tags (all selected must match)"
              options={ALL_TAGS}
              selected={filters.tags}
              onToggle={(value) => patch({ tags: toggle(filters.tags, value) })}
            />
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-[9.5px] uppercase tracking-[0.16em] text-muted-foreground/70">Declared from</span>
                <Input
                  type="date"
                  value={filters.from}
                  onChange={(event) => patch({ from: event.target.value })}
                  className="h-9 rounded-lg border-border/60 bg-background/50 text-[11.5px]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[9.5px] uppercase tracking-[0.16em] text-muted-foreground/70">Declared to</span>
                <Input
                  type="date"
                  value={filters.to}
                  onChange={(event) => patch({ to: event.target.value })}
                  className="h-9 rounded-lg border-border/60 bg-background/50 text-[11.5px]"
                />
              </label>
            </div>
            <p className="text-[10.5px] leading-snug text-muted-foreground">
              Licence and date facets read only declared values. Entries with no declared date are excluded while a date
              range is active rather than being given a guessed timestamp.
            </p>
          </div>
        ) : null}

        <div className="space-y-2 rounded-xl border border-border/60 bg-muted/20 p-3">
          <p className="text-[9.5px] uppercase tracking-[0.16em] text-muted-foreground/70">Saved searches & presets</p>
          <div className="flex flex-wrap gap-1.5">
            {SOFTWARE_FILTER_PRESETS.map((preset) => (
              <Button
                key={preset.id}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setFilters(preset.filters)}
                className="h-7 rounded-lg px-2 text-[11px]"
              >
                <Bookmark className="h-3 w-3" /> {preset.name}
              </Button>
            ))}
          </div>
          {saved.length ? (
            <div className="flex flex-wrap gap-1.5">
              {saved.map((row) => (
                <span key={row.id} className="inline-flex items-center rounded-lg border border-primary/30 bg-primary/10">
                  <button
                    type="button"
                    onClick={() => setFilters(row.filters)}
                    className="px-2 py-1 text-[11px] font-medium text-primary"
                  >
                    {row.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSaved(deleteSavedSearch(row.id))}
                    aria-label={`Delete saved search ${row.name}`}
                    className="px-1.5 py-1 text-primary/70 hover:text-primary"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-[10.5px] text-muted-foreground">
              No saved searches yet. Save the current filters to re-run this query in a later session.
            </p>
          )}
          <div className="flex gap-2">
            <Input
              value={presetName}
              onChange={(event) => setPresetName(event.target.value)}
              placeholder="Name this search…"
              className="h-9 flex-1 rounded-lg border-border/60 bg-background/50 text-[11.5px]"
              aria-label="Saved search name"
            />
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setSaved(saveSearch(presetName, filters));
                setPresetName("");
              }}
              className="h-9 rounded-lg px-3 text-[11px]"
            >
              <BookmarkPlus className="h-3.5 w-3.5" /> Save
            </Button>
          </div>
        </div>
      </HtcCard>

      {results.length ? (
        <div className="grid gap-2 md:grid-cols-2">
          {results.map((entry) => (
            <Link key={`${entry.category}:${entry.id}`} to={entry.detailHref}>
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
                        filters.tags.includes(tag) ? "border-primary/40 bg-primary/10 text-primary" : undefined,
                      )}
                    >
                      {tag}
                    </Chip>
                  ))}
                  {entry.at ? <Chip>{entry.at.slice(0, 10)}</Chip> : null}
                </div>
              </HtcCard>
            </Link>
          ))}
        </div>
      ) : (
        <HtcCard variant="quiet" className="p-5 text-center">
          <p className="text-sm font-semibold">No registry entries found</p>
          <p className="mt-1 text-[12px] text-muted-foreground">
            Try a product name, repository, module, category, lifecycle state, tag or evidence phrase — or widen the
            platform, licence and date filters.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setFilters(EMPTY_FILTERS)}
            className="mt-3 rounded-lg"
          >
            Clear filters
          </Button>
        </HtcCard>
      )}
    </section>
  );
}

function FacetGroup({
  label,
  options,
  selected,
  onToggle,
}: {
  label: string;
  options: string[];
  selected: string[];
  onToggle: (value: string) => void;
}) {
  if (!options.length) return null;
  return (
    <div className="space-y-1.5">
      <p className="text-[9.5px] uppercase tracking-[0.16em] text-muted-foreground/70">{label}</p>
      <div className="flex max-h-28 flex-wrap gap-1 overflow-y-auto">
        {options.map((option) => {
          const active = selected.includes(option);
          return (
            <button
              key={option}
              type="button"
              aria-pressed={active}
              onClick={() => onToggle(option)}
              className={cn(
                "rounded-md border px-1.5 py-0.5 text-[10px] transition-colors",
                active
                  ? "border-primary/50 bg-primary/15 text-primary"
                  : "border-border/60 bg-muted/40 text-muted-foreground hover:text-foreground",
              )}
            >
              {option}
            </button>
          );
        })}
      </div>
    </div>
  );
}
