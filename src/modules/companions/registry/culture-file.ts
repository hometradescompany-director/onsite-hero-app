// Culture file parsing — CSV or JSON to validated import rows.
// Pure and client-safe so the hall manager can preview before committing.

import {
  ENTITY_STATUSES,
  ENTITY_TIERS,
  type EntityImportRow,
  type EntityStatus,
  type ImportIssue,
  type ImportPreview,
} from "./hall.types";

const REQUIRED = ["culture", "tier", "house", "slug", "name", "epithet", "domain"] as const;

const HEADER_ALIASES: Record<string, string> = {
  system_prompt: "systemPrompt",
  systemprompt: "systemPrompt",
  prompt: "systemPrompt",
  portrait_key: "portraitKey",
  portraitkey: "portraitKey",
  portrait: "portraitKey",
  sort_order: "sortOrder",
  sortorder: "sortOrder",
  order: "sortOrder",
};

function canonicalKey(key: string): string {
  const trimmed = key.trim();
  const lower = trimmed.toLowerCase();
  return HEADER_ALIASES[lower] ?? lower;
}

/** Slugs are the register's public address: lowercase, dash separated. */
export function normaliseSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** RFC-4180-ish CSV split that honours quoted fields and embedded newlines. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"') {
      quoted = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch !== "\r") {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

function validateRow(
  input: Record<string, unknown>,
  line: number,
  seen: Set<string>,
  issues: ImportIssue[],
): EntityImportRow | null {
  const record: Record<string, string> = {};
  for (const [key, value] of Object.entries(input)) {
    record[canonicalKey(key)] = value === null || value === undefined ? "" : String(value).trim();
  }

  const missing = REQUIRED.filter((field) => !record[field]);
  if (missing.length) {
    issues.push({ line, reason: `missing ${missing.join(", ")}`, raw: record["slug"] ?? "" });
    return null;
  }

  const slug = normaliseSlug(record["slug"]!);
  if (!slug) {
    issues.push({ line, reason: "slug reduces to nothing" });
    return null;
  }
  if (seen.has(slug)) {
    issues.push({ line, reason: `duplicate slug '${slug}' within this file`, raw: slug });
    return null;
  }
  seen.add(slug);

  const tier = record["tier"]!.toLowerCase();
  if (!(ENTITY_TIERS as string[]).includes(tier)) {
    issues.push({ line, reason: `unknown tier '${tier}'`, raw: slug });
    return null;
  }

  const statusRaw = (record["status"] ?? "dormant").toLowerCase();
  if (!(ENTITY_STATUSES as string[]).includes(statusRaw)) {
    issues.push({ line, reason: `unknown status '${statusRaw}'`, raw: slug });
    return null;
  }

  const sortOrderRaw = record["sortOrder"];
  const sortOrder = sortOrderRaw ? Number(sortOrderRaw) : undefined;
  if (sortOrderRaw && (!Number.isFinite(sortOrder) || sortOrder! < 0)) {
    issues.push({ line, reason: `sortOrder '${sortOrderRaw}' is not a number`, raw: slug });
    return null;
  }

  return {
    culture: record["culture"]!.toLowerCase(),
    tier,
    house: record["house"]!.toLowerCase(),
    slug,
    name: record["name"]!,
    epithet: record["epithet"]!,
    domain: record["domain"]!,
    hail: record["hail"] ?? "",
    opening: record["opening"] ?? "",
    systemPrompt: record["systemPrompt"] ?? "",
    portraitKey: record["portraitKey"] || null,
    status: statusRaw as EntityStatus,
    ...(sortOrder === undefined ? {} : { sortOrder }),
  };
}

/**
 * Parse a culture file. Accepts JSON (array, or `{ entities: [...] }`) or CSV
 * with a header row. Every rejected row is reported with its reason — nothing
 * is dropped silently.
 */
export function parseCultureFile(text: string, filename = ""): ImportPreview {
  const issues: ImportIssue[] = [];
  const seen = new Set<string>();
  const trimmed = text.trim();
  if (!trimmed) return { valid: [], issues: [{ line: 0, reason: "file is empty" }] };

  const looksJson = trimmed.startsWith("[") || trimmed.startsWith("{") || filename.endsWith(".json");

  if (looksJson) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch (err) {
      return {
        valid: [],
        issues: [{ line: 0, reason: `invalid JSON: ${(err as Error).message}` }],
      };
    }
    const list = Array.isArray(parsed)
      ? parsed
      : Array.isArray((parsed as { entities?: unknown }).entities)
        ? ((parsed as { entities: unknown[] }).entities as unknown[])
        : null;
    if (!list) {
      return { valid: [], issues: [{ line: 0, reason: "JSON must be an array or { entities: [] }" }] };
    }
    const valid: EntityImportRow[] = [];
    list.forEach((item, index) => {
      if (typeof item !== "object" || item === null) {
        issues.push({ line: index + 1, reason: "entry is not an object" });
        return;
      }
      const row = validateRow(item as Record<string, unknown>, index + 1, seen, issues);
      if (row) valid.push(row);
    });
    return { valid, issues };
  }

  const table = parseCsv(trimmed);
  if (table.length < 2) {
    return { valid: [], issues: [{ line: 0, reason: "CSV needs a header row and at least one entity" }] };
  }
  const header = table[0]!.map((h) => canonicalKey(h));
  const valid: EntityImportRow[] = [];
  table.slice(1).forEach((cells, index) => {
    const record: Record<string, unknown> = {};
    header.forEach((key, col) => {
      record[key] = cells[col] ?? "";
    });
    const row = validateRow(record, index + 2, seen, issues);
    if (row) valid.push(row);
  });
  return { valid, issues };
}

/** The header the loader documents in the UI. */
export const CULTURE_CSV_HEADER =
  "culture,tier,house,slug,name,epithet,domain,hail,opening,system_prompt,portrait_key,status,sort_order";
