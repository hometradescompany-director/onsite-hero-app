// Companions hall — shared types for the register, its continuity numbers and
// the release waves that let cultures arrive over time.
//
// Owns: nothing. Knows: the shape of public.entity_register,
// public.entity_culture_blocks and public.entity_release_waves.

export type EntityStatus = "active" | "dormant" | "held";
export type EntityTier = "historic" | "legendary" | "mythic";

export const ENTITY_STATUSES: EntityStatus[] = ["active", "dormant", "held"];
export const ENTITY_TIERS: EntityTier[] = ["historic", "legendary", "mythic"];

/** One identity in the hall, as the manager sees it. */
export type HallEntity = {
  id: string;
  entityNumber: number;
  entityCode: string;
  culture: string;
  tier: string;
  house: string;
  slug: string;
  name: string;
  epithet: string;
  domain: string;
  hail: string;
  opening: string;
  portraitKey: string | null;
  status: EntityStatus;
  sortOrder: number;
};

export type HallPage = {
  rows: HallEntity[];
  total: number;
  page: number;
  pageSize: number;
};

export type HallFilters = {
  search?: string;
  culture?: string;
  tier?: string;
  status?: EntityStatus;
  page?: number;
  pageSize?: number;
};

export type CultureBlock = {
  culture: string;
  label: string;
  blockStart: number;
  blockEnd: number;
  sortOrder: number;
};

export type ReleaseWave = {
  id: string;
  label: string;
  culture: string;
  tier: string | null;
  targetStatus: EntityStatus;
  releaseAt: string;
  releasedAt: string | null;
  releasedCount: number;
  cancelledAt: string | null;
  notes: string;
};

/** A row as it arrives from a CSV or JSON culture file, before validation. */
export type EntityImportRow = {
  culture: string;
  tier: string;
  house: string;
  slug: string;
  name: string;
  epithet: string;
  domain: string;
  hail?: string;
  opening?: string;
  systemPrompt?: string;
  portraitKey?: string | null;
  status?: EntityStatus;
  sortOrder?: number;
};

export type ImportIssue = { line: number; reason: string; raw?: string };

export type ImportPreview = {
  valid: EntityImportRow[];
  issues: ImportIssue[];
};

export type ImportResult = {
  created: number;
  updated: number;
  skipped: number;
  issues: ImportIssue[];
};
