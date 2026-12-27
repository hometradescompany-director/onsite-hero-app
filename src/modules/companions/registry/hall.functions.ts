// Hall — staff-guarded server functions.
//
// Every mutation proves staff standing through the caller's own RLS-scoped
// client before touching the service-role write path, and emits an event so
// the hall has its own auditable timeline.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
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

type Ctx = { supabase: any; userId: string };

async function requireStaff(context: Ctx) {
  const { data, error } = await context.supabase.rpc("is_staff", { _user_id: context.userId });
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Staff standing required to manage the hall");
  return context.userId;
}

async function emit(
  name: string,
  payload: Record<string, unknown>,
  actorUserId: string,
  cellId?: string,
) {
  const { adminEmitEvents } = await import("@/modules/steward/lib/admin-emit");
  await adminEmitEvents(
    [
      {
        name,
        pillar: "steward",
        cellKind: "entity_register",
        ...(cellId ? { cellId } : {}),
        payload: JSON.parse(JSON.stringify(payload)),
      },
    ],
    { actorUserId },
  );
}

// ------------------------------------------------------------------ reading

export const listHall = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: HallFilters) => data ?? {})
  .handler(async ({ data, context }): Promise<HallPage> => {
    await requireStaff(context as Ctx);
    const { listHallEntities } = await import("./hall.server");
    return listHallEntities(data);
  });

export const listHallCultures = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(
    async ({
      context,
    }): Promise<{
      blocks: CultureBlock[];
      summary: Array<{ culture: string; status: EntityStatus; count: number }>;
    }> => {
      await requireStaff(context as Ctx);
      const { listCultureBlocks, cultureSummary } = await import("./hall.server");
      const [blocks, summary] = await Promise.all([listCultureBlocks(), cultureSummary()]);
      return { blocks, summary };
    },
  );

// ----------------------------------------------------------------- mutation

export const setEntityState = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: { id: string; status?: EntityStatus; tier?: string; sortOrder?: number }) => {
      if (!data?.id) throw new Error("id is required");
      return data;
    },
  )
  .handler(async ({ data, context }): Promise<HallEntity> => {
    const actor = await requireStaff(context as Ctx);
    const { updateEntity } = await import("./hall.server");
    const row = await updateEntity(data.id, {
      ...(data.status ? { status: data.status } : {}),
      ...(data.tier ? { tier: data.tier } : {}),
      ...(data.sortOrder === undefined ? {} : { sortOrder: data.sortOrder }),
    });
    await emit(
      "entity.hall_state_changed",
      { entityNumber: row.entityNumber, slug: row.slug, status: row.status, tier: row.tier },
      actor,
      row.id,
    );
    return row;
  });

export const bulkSetState = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: { culture: string; tier?: string | null; status?: EntityStatus; toTier?: string }) => {
      if (!data?.culture) throw new Error("culture is required");
      return data;
    },
  )
  .handler(async ({ data, context }): Promise<{ affected: number }> => {
    const actor = await requireStaff(context as Ctx);
    const { bulkUpdate } = await import("./hall.server");
    const affected = await bulkUpdate(
      { culture: data.culture, tier: data.tier ?? null },
      {
        ...(data.status ? { status: data.status } : {}),
        ...(data.toTier ? { tier: data.toTier } : {}),
      },
    );
    await emit(
      "entity.hall_bulk_changed",
      { culture: data.culture, tier: data.tier ?? null, status: data.status ?? null, affected },
      actor,
    );
    return { affected };
  });

export const importCultureEntities = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { rows: EntityImportRow[]; updateExisting?: boolean }) => {
    if (!Array.isArray(data?.rows) || !data.rows.length) throw new Error("no rows to import");
    if (data.rows.length > 5000) throw new Error("import is limited to 5000 entities per file");
    return data;
  })
  .handler(async ({ data, context }): Promise<ImportResult> => {
    const actor = await requireStaff(context as Ctx);
    const { importEntities } = await import("./hall.server");
    const result = await importEntities(data.rows, {
      updateExisting: data.updateExisting ?? true,
    });
    await emit(
      "entity.culture_imported",
      {
        created: result.created,
        updated: result.updated,
        skipped: result.skipped,
        cultures: [...new Set(data.rows.map((r) => r.culture))],
      },
      actor,
    );
    return result;
  });

// -------------------------------------------------------------------- waves

export const listReleaseWaves = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ReleaseWave[]> => {
    await requireStaff(context as Ctx);
    const { listWaves } = await import("./hall.server");
    return listWaves();
  });

export const scheduleReleaseWave = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: {
      label: string;
      culture: string;
      tier?: string | null;
      targetStatus: EntityStatus;
      releaseAt: string;
      notes?: string;
    }) => {
      if (!data?.label || !data?.culture) throw new Error("label and culture are required");
      return data;
    },
  )
  .handler(async ({ data, context }): Promise<ReleaseWave> => {
    const actor = await requireStaff(context as Ctx);
    const { scheduleWave } = await import("./hall.server");
    const wave = await scheduleWave({
      label: data.label,
      culture: data.culture,
      tier: data.tier ?? null,
      targetStatus: data.targetStatus,
      releaseAt: data.releaseAt,
      ...(data.notes === undefined ? {} : { notes: data.notes }),
    });
    await emit("entity.wave_scheduled", { ...wave }, actor);
    return wave;
  });

export const cancelReleaseWave = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { id: string }) => {
    if (!data?.id) throw new Error("id is required");
    return data;
  })
  .handler(async ({ data, context }) => {
    const actor = await requireStaff(context as Ctx);
    const { cancelWave } = await import("./hall.server");
    await cancelWave(data.id);
    await emit("entity.wave_cancelled", { waveId: data.id }, actor);
    return { ok: true };
  });

export const releaseWaveNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { id: string }) => {
    if (!data?.id) throw new Error("id is required");
    return data;
  })
  .handler(async ({ data, context }): Promise<{ released: number }> => {
    const actor = await requireStaff(context as Ctx);
    const { listWaves, applyWave } = await import("./hall.server");
    const wave = (await listWaves()).find((w) => w.id === data.id);
    if (!wave) throw new Error("wave not found");
    if (wave.releasedAt) throw new Error("wave already released");
    if (wave.cancelledAt) throw new Error("wave was cancelled and cannot be released");
    const released = await applyWave(wave);
    await emit("entity.wave_released", { waveId: wave.id, label: wave.label, released }, actor);
    return { released };
  });

// ------------------------------------------------------------- prepopulate

export const prepopulateContinuity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(
    async ({
      context,
    }): Promise<{ seeded: ImportResult; scheduled: number; releasedNow: number }> => {
      const actor = await requireStaff(context as Ctx);
      const { FIRST_WAVE_SEEDS, SCHEDULED_WAVES } = await import("./seeds");
      const { importEntities, listWaves, scheduleWave, applyWave } = await import("./hall.server");

      const seeded = await importEntities(FIRST_WAVE_SEEDS, { updateExisting: true });

      const existing = await listWaves();
      let scheduled = 0;
      let releasedNow = 0;
      for (const spec of SCHEDULED_WAVES) {
        if (existing.some((w) => w.label === spec.label)) continue;
        const releaseAt = new Date(Date.now() + spec.inDays * 86_400_000).toISOString();
        const wave = await scheduleWave({
          label: spec.label,
          culture: spec.culture,
          tier: spec.tier,
          targetStatus: spec.targetStatus,
          releaseAt,
          notes: spec.notes,
        });
        scheduled += 1;
        if (spec.inDays === 0) releasedNow += await applyWave(wave);
      }

      await emit(
        "entity.continuity_prepopulated",
        { created: seeded.created, updated: seeded.updated, scheduled, releasedNow },
        actor,
      );
      return { seeded, scheduled, releasedNow };
    },
  );
