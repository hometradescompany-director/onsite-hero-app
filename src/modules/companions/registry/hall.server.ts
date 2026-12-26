// Hall — server-only register operations (service role).
//
// Owns nothing; it is the write path onto public.entity_register,
// public.entity_culture_blocks and public.entity_release_waves. Every caller
// must have already proven staff standing.

import { safeIlikePattern } from "@/lib/postgrest-filter";
import type {
  CultureBlock,
  EntityImportRow,
  EntityStatus,
  HallEntity,
  HallFilters,
  HallPage,
  ImportResult,
  ReleaseWave,
} from "./hall.types";

const COLUMNS =
  "id, entity_number, entity_code, culture, tier, house, slug, name, epithet, domain, hail, opening, portrait_key, status, sort_order";

type Row = Record<string, unknown>;

function toEntity(row: Row): HallEntity {
  return {
    id: String(row["id"]),
    entityNumber: Number(row["entity_number"]),
    entityCode: String(row["entity_code"]),
    culture: String(row["culture"]),
    tier: String(row["tier"]),
    house: String(row["house"]),
    slug: String(row["slug"]),
    name: String(row["name"]),
    epithet: String(row["epithet"]),
    domain: String(row["domain"]),
    hail: String(row["hail"] ?? ""),
    opening: String(row["opening"] ?? ""),
    portraitKey: (row["portrait_key"] as string | null) ?? null,
    status: String(row["status"]) as EntityStatus,
    sortOrder: Number(row["sort_order"]),
  };
}

function toWave(row: Row): ReleaseWave {
  return {
    id: String(row["id"]),
    label: String(row["label"]),
    culture: String(row["culture"]),
    tier: (row["tier"] as string | null) ?? null,
    targetStatus: String(row["target_status"]) as EntityStatus,
    releaseAt: String(row["release_at"]),
    releasedAt: (row["released_at"] as string | null) ?? null,
    releasedCount: Number(row["released_count"] ?? 0),
    cancelledAt: (row["cancelled_at"] as string | null) ?? null,
    notes: String(row["notes"] ?? ""),
  };
}

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as {
    from: (table: string) => any;
    rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: any; error: any }>;
  };
}

// ------------------------------------------------------------------ reading

export async function listHallEntities(filters: HallFilters): Promise<HallPage> {
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(200, Math.max(1, filters.pageSize ?? 40));
  const from = (page - 1) * pageSize;

  let query = (await admin())
    .from("entity_register")
    .select(COLUMNS, { count: "exact" })
    .order("sort_order", { ascending: true })
    .order("entity_number", { ascending: true })
    .range(from, from + pageSize - 1);

  if (filters.culture) query = query.eq("culture", filters.culture);
  if (filters.tier) query = query.eq("tier", filters.tier);
  if (filters.status) query = query.eq("status", filters.status);
  const term = safeIlikePattern(filters.search);
  if (term) {
    query = query.or(
      `name.ilike.${term},slug.ilike.${term},epithet.ilike.${term},house.ilike.${term},entity_code.ilike.${term}`,
    );
  }

  const { data, error, count } = await query;
  if (error) throw new Error(error.message);
  return {
    rows: (data ?? []).map(toEntity),
    total: count ?? 0,
    page,
    pageSize,
  };
}

export async function listCultureBlocks(): Promise<CultureBlock[]> {
  const { data, error } = await (await admin())
    .from("entity_culture_blocks")
    .select("culture, label, block_start, block_end, sort_order")
    .order("sort_order", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).map((row: Row) => ({
    culture: String(row["culture"]),
    label: String(row["label"]),
    blockStart: Number(row["block_start"]),
    blockEnd: Number(row["block_end"]),
    sortOrder: Number(row["sort_order"]),
  }));
}

export async function cultureSummary(): Promise<
  Array<{ culture: string; status: EntityStatus; count: number }>
> {
  const { data, error } = await (await admin())
    .from("entity_register")
    .select("culture, status");
  if (error) throw new Error(error.message);
  const tally = new Map<string, number>();
  for (const row of (data ?? []) as Row[]) {
    const key = `${row["culture"]}|${row["status"]}`;
    tally.set(key, (tally.get(key) ?? 0) + 1);
  }
  return [...tally.entries()].map(([key, count]) => {
    const [culture, status] = key.split("|");
    return { culture: culture!, status: status as EntityStatus, count };
  });
}

// --------------------------------------------------------------- numbering

async function nextNumberFor(culture: string): Promise<number> {
  const { data, error } = await (await admin()).rpc("allocate_entity_number", {
    _culture: culture,
  });
  if (error) throw new Error(error.message);
  return Number(data);
}

function codePrefix(culture: string, tier: string): string {
  return `${culture.slice(0, 3).toUpperCase()}-${tier.slice(0, 3).toUpperCase()}`;
}

async function nextCodeFor(culture: string, tier: string): Promise<string> {
  const prefix = codePrefix(culture, tier);
  const { data, error } = await (await admin())
    .from("entity_register")
    .select("entity_code")
    .like("entity_code", `${prefix}-%`)
    .order("entity_code", { ascending: false })
    .limit(1);
  if (error) throw new Error(error.message);
  const last = (data ?? [])[0]?.entity_code as string | undefined;
  const nextIndex = last ? Number(last.split("-")[2]) + 1 : 1;
  return `${prefix}-${String(nextIndex).padStart(6, "0")}`;
}

// ------------------------------------------------------------------ writing

/**
 * Insert or update many identities in one pass. Existing slugs are updated in
 * place and keep their continuity number; new slugs are numbered from their
 * culture's block.
 */
export async function importEntities(
  rows: EntityImportRow[],
  options: { updateExisting: boolean },
): Promise<ImportResult> {
  const client = await admin();
  const result: ImportResult = { created: 0, updated: 0, skipped: 0, issues: [] };
  if (!rows.length) return result;

  const slugs = rows.map((r) => r.slug);
  const { data: existingRows, error: existingError } = await client
    .from("entity_register")
    .select("id, slug, entity_number")
    .in("slug", slugs);
  if (existingError) throw new Error(existingError.message);
  const existing = new Map<string, { id: string }>(
    (existingRows ?? []).map((r: Row) => [String(r["slug"]), { id: String(r["id"]) }]),
  );

  for (const [index, row] of rows.entries()) {
    const shared = {
      culture: row.culture,
      tier: row.tier,
      house: row.house,
      name: row.name,
      epithet: row.epithet,
      domain: row.domain,
      hail: row.hail ?? "",
      opening: row.opening ?? "",
      system_prompt: row.systemPrompt ?? "",
      portrait_key: row.portraitKey ?? null,
      status: row.status ?? "dormant",
      ...(row.sortOrder === undefined ? {} : { sort_order: row.sortOrder }),
    };

    const found = existing.get(row.slug);
    if (found) {
      if (!options.updateExisting) {
        result.skipped += 1;
        continue;
      }
      const { error } = await client.from("entity_register").update(shared).eq("id", found.id);
      if (error) {
        result.issues.push({ line: index + 1, reason: error.message, raw: row.slug });
        continue;
      }
      result.updated += 1;
      continue;
    }

    try {
      const entityNumber = await nextNumberFor(row.culture);
      const entityCode = await nextCodeFor(row.culture, row.tier);
      const { error } = await client.from("entity_register").insert({
        ...shared,
        slug: row.slug,
        entity_number: entityNumber,
        entity_code: entityCode,
        sort_order: row.sortOrder ?? 1000,
      });
      if (error) {
        result.issues.push({ line: index + 1, reason: error.message, raw: row.slug });
        continue;
      }
      result.created += 1;
    } catch (err) {
      result.issues.push({ line: index + 1, reason: (err as Error).message, raw: row.slug });
    }
  }

  return result;
}

export async function updateEntity(
  id: string,
  patch: Partial<Pick<HallEntity, "status" | "tier" | "sortOrder" | "house">>,
): Promise<HallEntity> {
  const payload: Row = {};
  if (patch.status) payload["status"] = patch.status;
  if (patch.tier) payload["tier"] = patch.tier;
  if (patch.house) payload["house"] = patch.house;
  if (patch.sortOrder !== undefined) payload["sort_order"] = patch.sortOrder;

  const { data, error } = await (await admin())
    .from("entity_register")
    .update(payload)
    .eq("id", id)
    .select(COLUMNS)
    .single();
  if (error) throw new Error(error.message);
  return toEntity(data as Row);
}

export async function bulkUpdate(
  scope: { culture: string; tier?: string | null },
  patch: { status?: EntityStatus; tier?: string },
): Promise<number> {
  const payload: Row = {};
  if (patch.status) payload["status"] = patch.status;
  if (patch.tier) payload["tier"] = patch.tier;
  if (!Object.keys(payload).length) return 0;

  let query = (await admin()).from("entity_register").update(payload).eq("culture", scope.culture);
  if (scope.tier) query = query.eq("tier", scope.tier);
  const { data, error } = await query.select("id");
  if (error) throw new Error(error.message);
  return (data ?? []).length;
}

// -------------------------------------------------------------------- waves

export async function listWaves(): Promise<ReleaseWave[]> {
  const { data, error } = await (await admin())
    .from("entity_release_waves")
    .select("*")
    .order("release_at", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).map(toWave);
}

export async function scheduleWave(input: {
  label: string;
  culture: string;
  tier: string | null;
  targetStatus: EntityStatus;
  releaseAt: string;
  notes?: string;
}): Promise<ReleaseWave> {
  const { data, error } = await (await admin())
    .from("entity_release_waves")
    .insert({
      label: input.label,
      culture: input.culture,
      tier: input.tier,
      target_status: input.targetStatus,
      release_at: input.releaseAt,
      notes: input.notes ?? "",
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return toWave(data as Row);
}

export async function cancelWave(id: string): Promise<void> {
  const { error } = await (await admin())
    .from("entity_release_waves")
    .update({ cancelled_at: new Date().toISOString() })
    .eq("id", id)
    .is("released_at", null);
  if (error) throw new Error(error.message);
}

/** Apply one wave now, regardless of its scheduled time. */
export async function applyWave(wave: ReleaseWave): Promise<number> {
  const released = await bulkUpdate(
    { culture: wave.culture, tier: wave.tier },
    { status: wave.targetStatus },
  );
  const { error } = await (await admin())
    .from("entity_release_waves")
    .update({ released_at: new Date().toISOString(), released_count: released })
    .eq("id", wave.id);
  if (error) throw new Error(error.message);
  return released;
}

/** Release every wave whose time has come. Used by the scheduled hook. */
export async function releaseDueWaves(): Promise<{ waves: number; entities: number }> {
  const { data, error } = await (await admin())
    .from("entity_release_waves")
    .select("*")
    .is("released_at", null)
    .is("cancelled_at", null)
    .lte("release_at", new Date().toISOString())
    .order("release_at", { ascending: true });
  if (error) throw new Error(error.message);

  let entities = 0;
  const due = (data ?? []).map(toWave);
  for (const wave of due) entities += await applyWave(wave);
  return { waves: due.length, entities };
}
