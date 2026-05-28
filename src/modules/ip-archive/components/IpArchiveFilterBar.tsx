import { Search, SlidersHorizontal, X, Lightbulb, Wrench, Building2, Users, Crown } from "lucide-react";
import { useState } from "react";
import type { IpCategory, IpPriority, IpStatus, ReviewHorizon } from "../types";
import { IP_CATEGORIES, IP_STATUSES, IP_PRIORITIES, REVIEW_HORIZONS } from "../types";

export function IpArchiveFilterBar({
  query,
  onQueryChange,
  selectedCategories,
  onCategoryToggle,
  selectedStatuses,
  onStatusToggle,
  selectedPriorities,
  onPriorityToggle,
  reviewHorizon,
  onReviewHorizonChange,
}: {
  query: string;
  onQueryChange: (q: string) => void;
  selectedCategories: IpCategory[];
  onCategoryToggle: (c: IpCategory) => void;
  selectedStatuses: IpStatus[];
  onStatusToggle: (s: IpStatus) => void;
  selectedPriorities: IpPriority[];
  onPriorityToggle: (p: IpPriority) => void;
  reviewHorizon: ReviewHorizon | "all";
  onReviewHorizonChange: (h: ReviewHorizon | "all") => void;
}) {
  const [showFilters, setShowFilters] = useState(false);

  const activeFilterCount =
    selectedCategories.length +
    selectedStatuses.length +
    selectedPriorities.length +
    (reviewHorizon !== "all" ? 1 : 0);

  return (
    <div className="space-y-3">
      {/* Search row */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search ideas, tags, concepts..."
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            className="w-full h-10 pl-9 pr-9 rounded-xl border border-input bg-background text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          />
          {query && (
            <button
              onClick={() => onQueryChange("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 h-6 w-6 grid place-items-center rounded-full hover:bg-muted"
            >
              <X className="h-3.5 w-3.5 text-muted-foreground" />
            </button>
          )}
        </div>
        <button
          onClick={() => setShowFilters((s) => !s)}
          className={`relative h-10 w-10 rounded-xl border flex items-center justify-center transition-colors ${
            showFilters || activeFilterCount > 0
              ? "border-primary/40 bg-primary/10 text-primary"
              : "border-input bg-background text-muted-foreground hover:bg-muted"
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" />
          {activeFilterCount > 0 && (
            <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-primary text-[10px] font-bold text-primary-foreground grid place-items-center">
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>

      {/* Filter panel */}
      {showFilters && (
        <div className="rounded-2xl border border-border bg-card p-4 space-y-4 shadow-card">
          {/* Categories */}
          <FilterGroup label="Category">
            {IP_CATEGORIES.map((cat) => (
              <FilterChip
                key={cat}
                active={selectedCategories.includes(cat)}
                onClick={() => onCategoryToggle(cat)}
              >
                {cat}
              </FilterChip>
            ))}
          </FilterGroup>

          {/* Status */}
          <FilterGroup label="Status">
            {IP_STATUSES.map((s) => (
              <FilterChip
                key={s}
                active={selectedStatuses.includes(s)}
                onClick={() => onStatusToggle(s)}
              >
                {s}
              </FilterChip>
            ))}
          </FilterGroup>

          {/* Priority */}
          <FilterGroup label="Priority">
            {IP_PRIORITIES.map((p) => (
              <FilterChip
                key={p}
                active={selectedPriorities.includes(p)}
                onClick={() => onPriorityToggle(p)}
                highlight={p === "Company-Changing"}
              >
                {p === "Company-Changing" && <Crown className="h-3 w-3" />}
                {p}
              </FilterChip>
            ))}
          </FilterGroup>

          {/* Review horizon */}
          <FilterGroup label="Review horizon">
            <FilterChip
              active={reviewHorizon === "all"}
              onClick={() => onReviewHorizonChange("all")}
            >
              All
            </FilterChip>
            {REVIEW_HORIZONS.map((h) => (
              <FilterChip
                key={h}
                active={reviewHorizon === h}
                onClick={() => onReviewHorizonChange(h)}
              >
                {h}
              </FilterChip>
            ))}
          </FilterGroup>

          {activeFilterCount > 0 && (
            <button
              onClick={() => {
                onQueryChange("");
                selectedCategories.forEach((c) => onCategoryToggle(c));
                selectedStatuses.forEach((s) => onStatusToggle(s));
                selectedPriorities.forEach((p) => onPriorityToggle(p));
                onReviewHorizonChange("all");
              }}
              className="text-xs text-muted-foreground hover:text-foreground underline"
            >
              Reset all filters
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function FilterGroup({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">{label}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  children,
  highlight,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  highlight?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors border ${
        active
          ? highlight
            ? "bg-primary/15 text-primary border-primary/40"
            : "bg-secondary text-secondary-foreground border-secondary"
          : "bg-background text-muted-foreground border-border hover:bg-muted"
      }`}
    >
      {children}
    </button>
  );
}
