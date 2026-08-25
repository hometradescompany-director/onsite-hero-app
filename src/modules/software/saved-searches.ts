// Software Hub — saved searches and filter presets.
//
// Presentation-only preference storage. Kept in the browser (localStorage) so
// it never becomes canonical registry state or a new authority.
import { EMPTY_FILTERS, type SoftwareFilterState } from "./search";

export interface SavedSoftwareSearch {
  id: string;
  name: string;
  createdAt: string;
  filters: SoftwareFilterState;
}

const STORAGE_KEY = "atlas.software-hub.saved-searches.v1";

/** Built-in presets. Always available, never stored, never editable. */
export const SOFTWARE_FILTER_PRESETS: SavedSoftwareSearch[] = [
  {
    id: "preset.unknown-heavy",
    name: "Unknowns and open questions",
    createdAt: "",
    filters: { ...EMPTY_FILTERS, query: "unknown", sort: "category" },
  },
  {
    id: "preset.operating-systems",
    name: "Operating products & repositories",
    createdAt: "",
    filters: { ...EMPTY_FILTERS, tags: ["operating"], sort: "name" },
  },
  {
    id: "preset.dependencies",
    name: "Dependency surface",
    createdAt: "",
    filters: { ...EMPTY_FILTERS, category: "Dependencies", sort: "name" },
  },
  {
    id: "preset.recent-events",
    name: "Most recent declared activity",
    createdAt: "",
    filters: { ...EMPTY_FILTERS, sort: "newest" },
  },
];

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function normalise(value: unknown): SavedSoftwareSearch | null {
  if (typeof value !== "object" || value === null) return null;
  const row = value as Record<string, unknown>;
  if (typeof row.id !== "string" || typeof row.name !== "string") return null;
  const filters = { ...EMPTY_FILTERS, ...(row.filters as object | undefined) } as SoftwareFilterState;
  return {
    id: row.id,
    name: row.name,
    createdAt: typeof row.createdAt === "string" ? row.createdAt : "",
    filters,
  };
}

export function loadSavedSearches(): SavedSoftwareSearch[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalise).filter((row): row is SavedSoftwareSearch => row !== null);
  } catch {
    return [];
  }
}

function persist(rows: SavedSoftwareSearch[]): SavedSoftwareSearch[] {
  if (isBrowser()) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(rows));
    } catch {
      /* storage unavailable — presets still work for this session */
    }
  }
  return rows;
}

export function saveSearch(name: string, filters: SoftwareFilterState): SavedSoftwareSearch[] {
  const trimmed = name.trim() || "Untitled search";
  const existing = loadSavedSearches().filter((row) => row.name !== trimmed);
  const row: SavedSoftwareSearch = {
    id: `saved.${Date.now().toString(36)}`,
    name: trimmed,
    createdAt: new Date().toISOString(),
    filters,
  };
  return persist([row, ...existing].slice(0, 24));
}

export function deleteSavedSearch(id: string): SavedSoftwareSearch[] {
  return persist(loadSavedSearches().filter((row) => row.id !== id));
}
