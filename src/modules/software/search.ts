// Software Hub — searchable projection of the declared registry content.
//
// This is derived from the existing registry arrays only. It creates no new
// authority, storage, events or canonical state. Facets that are not declared
// anywhere in the registry stay explicitly "undeclared" rather than guessed.
import {
  AGENTS,
  CHANGES,
  CONSTRAINTS,
  DECISIONS,
  DEPENDENCIES,
  DEPLOYMENTS,
  ENVIRONMENTS,
  EVENTS,
  MODULES,
  OBSERVATIONS,
  PRODUCTS,
  QUESTIONS,
  REPOSITORIES,
} from "./registry";

export type SoftwareSearchCategory =
  | "Products"
  | "Repositories"
  | "Modules"
  | "Dependencies"
  | "Environments"
  | "Deployments"
  | "Decisions"
  | "Constraints"
  | "Events"
  | "Observations"
  | "Agents"
  | "Changes"
  | "Questions";

export interface SoftwareSearchItem {
  id: string;
  name: string;
  category: SoftwareSearchCategory;
  /** Category listing page. */
  href: string;
  /** Read-only detail page for this single entry. */
  detailHref: string;
  summary: string;
  tags: string[];
  /** Declared languages, frameworks, providers, tiers — never inferred. */
  platforms: string[];
  /** Declared licence, or "undeclared" when the registry does not state one. */
  license: string;
  /** First ISO timestamp declared on the entry, if any. */
  at: string | null;
  searchText: string;
}

const CATEGORY_HREF: Record<SoftwareSearchCategory, string> = {
  Products: "/more/software/products",
  Repositories: "/more/software/repositories",
  Modules: "/more/software/modules",
  Dependencies: "/more/software/dependencies",
  Environments: "/more/software/deployments",
  Deployments: "/more/software/deployments",
  Decisions: "/more/software/decisions",
  Constraints: "/more/software/constraints",
  Events: "/more/software/events",
  Observations: "/more/software/observations",
  Agents: "/more/software/agents",
  Changes: "/more/software/changes",
  Questions: "/more/software/questions",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function fieldText(value: unknown): string {
  if (!isRecord(value)) return "";
  if (value.kind === "known") return flattenText(value.value).join(" ");
  if (value.kind === "unknown") return [value.absence, value.question].filter(Boolean).join(" ");
  return "";
}

function flattenText(value: unknown, depth = 0): string[] {
  if (depth > 4 || value === null || value === undefined) return [];
  if (["string", "number", "boolean"].includes(typeof value)) return [String(value)];
  if (Array.isArray(value)) return value.flatMap((entry) => flattenText(entry, depth + 1));
  if (!isRecord(value)) return [];
  if (value.kind === "known" || value.kind === "unknown") return [fieldText(value)];
  return Object.entries(value).flatMap(([key, entry]) => [key, ...flattenText(entry, depth + 1)]);
}

function textFrom(source: Record<string, unknown>, preferred: string[]): string {
  const matches = preferred.flatMap((key) => flattenText(source[key]));
  return matches.join(" ").replace(/\s+/g, " ").trim();
}

function words(...values: unknown[]): string[] {
  return values
    .flatMap((value) => flattenText(value))
    .flatMap((value) => value.split(/[\s·,;/]+/))
    .map((value) => value.trim().toLowerCase())
    .filter((value) => value.length > 2)
    .filter((value, index, all) => all.indexOf(value) === index)
    .slice(0, 8);
}

/** Known-only unwrap: a Field<T> that is unknown contributes nothing. */
function knownValue(value: unknown): unknown {
  if (isRecord(value) && value.kind === "known") return value.value;
  if (isRecord(value) && value.kind === "unknown") return undefined;
  return value;
}

function platformsOf(record: Record<string, unknown>): string[] {
  const raw = [
    knownValue(record.languages),
    knownValue(record.frameworks),
    knownValue(record.provider),
    record.tier,
    record.dependencyClass,
  ];
  return raw
    .flatMap((value) => (Array.isArray(value) ? value : value === undefined ? [] : [value]))
    .map((value) => String(value).trim())
    .filter((value) => value.length > 0)
    .filter((value, index, all) => all.indexOf(value) === index);
}

const ISO_PATTERN = /\d{4}-\d{2}-\d{2}(?:T[\d:.]+Z?)?/;

function dateOf(record: Record<string, unknown>): string | null {
  const candidates = [record.at, record.lastMeaningfulChange, record.reassessment]
    .map((value) => knownValue(value))
    .filter((value): value is string => typeof value === "string");
  for (const value of candidates) {
    const match = ISO_PATTERN.exec(value);
    if (match) return match[0];
  }
  return null;
}

function licenseOf(record: Record<string, unknown>): string {
  const declared = knownValue(record.license);
  return typeof declared === "string" && declared.trim().length > 0 ? declared.trim() : "undeclared";
}

function item(
  category: SoftwareSearchCategory,
  id: string,
  name: string,
  source: object,
  preferred: string[],
  extraTags: string[] = [],
): SoftwareSearchItem {
  const record = source as Record<string, unknown>;
  const summary = textFrom(record, preferred) || "Declared registry entry with no summary field.";
  const tags = [category.toLowerCase(), ...extraTags, ...words(record.kind, record.lifecycle, record.domain, record.status)]
    .filter((tag) => tag.length > 0)
    .filter((tag, index, all) => all.indexOf(tag) === index)
    .slice(0, 10);
  const platforms = platformsOf(record);
  const license = licenseOf(record);
  const at = dateOf(record);
  const searchText = [id, name, category, summary, tags.join(" "), platforms.join(" "), flattenText(record).join(" ")]
    .join(" ")
    .toLowerCase();
  return {
    id,
    name,
    category,
    href: CATEGORY_HREF[category],
    detailHref: `/more/software/entry/${encodeURIComponent(id)}`,
    summary,
    tags,
    platforms,
    license,
    at,
    searchText,
  };
}

export const SOFTWARE_SEARCH_INDEX: SoftwareSearchItem[] = [
  ...PRODUCTS.map((entry) => item("Products", entry.id, entry.name, entry, ["purpose", "risks", "interfaces"], [entry.lifecycle])),
  ...REPOSITORIES.map((entry) => item("Repositories", entry.id, entry.name, entry, ["purpose", "provider", "deploymentStatus", "testStatus"], [entry.lifecycle])),
  ...MODULES.map((entry) => item("Modules", entry.id, entry.name, entry, ["purpose"], [entry.lifecycle])),
  ...DEPENDENCIES.map((entry) => item("Dependencies", entry.id, entry.name, entry, ["purpose", "concerns", "versionConstraint"], [entry.dependencyClass])),
  ...ENVIRONMENTS.map((entry) => item("Environments", entry.id, entry.name, entry, ["deployedVersion", "configurationProvenance"], [entry.tier])),
  ...DEPLOYMENTS.map((entry) => item("Deployments", entry.id, entry.id, entry, ["version", "outcome", "authorisedBy"], [entry.outcome])),
  ...DECISIONS.map((entry) => item("Decisions", entry.id, entry.question, entry, ["question", "context", "chosen", "consequence"], [entry.lifecycle, entry.reversibility])),
  ...CONSTRAINTS.map((entry) => item("Constraints", entry.id, entry.name, entry, ["statement", "rationale", "verdict"], [entry.constraintType, entry.verdict])),
  ...EVENTS.map((entry) => item("Events", entry.id, entry.summary, entry, ["summary", "verb"], [entry.verb])),
  ...OBSERVATIONS.map((entry) => item("Observations", entry.id, entry.statement, entry, ["statement", "evidence"], [entry.status])),
  ...AGENTS.map((entry) => item("Agents", entry.id, entry.name, entry, ["purpose", "permissions", "allowedActions", "prohibitedActions"], [entry.currentAuthority])),
  ...CHANGES.map((entry) => item("Changes", entry.id, entry.title, entry, ["title", "reference", "note"], [entry.state, entry.kind])),
  ...QUESTIONS.map((entry) => item("Questions", entry.id, entry.question, entry, ["question", "whyItMatters"], [entry.category, entry.status])),
];

// ── Facets, filters and sorting ───────────────────────────────────────────

export type SoftwareSortKey = "relevance" | "name" | "category" | "newest" | "oldest";

export interface SoftwareFilterState {
  query: string;
  category: SoftwareSearchCategory | "All";
  platforms: string[];
  licenses: string[];
  tags: string[];
  from: string;
  to: string;
  sort: SoftwareSortKey;
}

export const EMPTY_FILTERS: SoftwareFilterState = {
  query: "",
  category: "All",
  platforms: [],
  licenses: [],
  tags: [],
  from: "",
  to: "",
  sort: "relevance",
};

function unique(values: string[]): string[] {
  return values.filter((value, index, all) => all.indexOf(value) === index).sort((a, b) => a.localeCompare(b));
}

export const ALL_PLATFORMS = unique(SOFTWARE_SEARCH_INDEX.flatMap((entry) => entry.platforms));
export const ALL_LICENSES = unique(SOFTWARE_SEARCH_INDEX.map((entry) => entry.license));
export const ALL_TAGS = unique(SOFTWARE_SEARCH_INDEX.flatMap((entry) => entry.tags));

export function activeFilterCount(filters: SoftwareFilterState): number {
  return (
    (filters.query.trim() ? 1 : 0) +
    (filters.category === "All" ? 0 : 1) +
    filters.platforms.length +
    filters.licenses.length +
    filters.tags.length +
    (filters.from ? 1 : 0) +
    (filters.to ? 1 : 0) +
    (filters.sort === "relevance" ? 0 : 1)
  );
}

export function applySoftwareFilters(
  filters: SoftwareFilterState,
  index: SoftwareSearchItem[] = SOFTWARE_SEARCH_INDEX,
): SoftwareSearchItem[] {
  const query = filters.query.trim().toLowerCase();
  const results = index.filter((entry) => {
    if (filters.category !== "All" && entry.category !== filters.category) return false;
    if (query && !entry.searchText.includes(query)) return false;
    if (filters.platforms.length && !filters.platforms.some((p) => entry.platforms.includes(p))) return false;
    if (filters.licenses.length && !filters.licenses.includes(entry.license)) return false;
    if (filters.tags.length && !filters.tags.every((tag) => entry.tags.includes(tag))) return false;
    if (filters.from) {
      if (!entry.at || entry.at.slice(0, 10) < filters.from) return false;
    }
    if (filters.to) {
      if (!entry.at || entry.at.slice(0, 10) > filters.to) return false;
    }
    return true;
  });

  const sorted = [...results];
  switch (filters.sort) {
    case "name":
      sorted.sort((a, b) => a.name.localeCompare(b.name));
      break;
    case "category":
      sorted.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
      break;
    case "newest":
      sorted.sort((a, b) => (b.at ?? "").localeCompare(a.at ?? "") || a.name.localeCompare(b.name));
      break;
    case "oldest":
      sorted.sort((a, b) => {
        if (!a.at && !b.at) return a.name.localeCompare(b.name);
        if (!a.at) return 1;
        if (!b.at) return -1;
        return a.at.localeCompare(b.at);
      });
      break;
    default:
      break;
  }
  return sorted;
}

export function findSearchItem(id: string): SoftwareSearchItem | undefined {
  return SOFTWARE_SEARCH_INDEX.find((entry) => entry.id === id);
}
