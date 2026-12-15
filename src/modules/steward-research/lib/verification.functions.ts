// Steward Research — fingerprint verification.
//
// A preserved snapshot is only evidence if it still hashes to the fingerprint
// recorded at retrieval time. This re-reads the stored snapshot, recomputes
// the digest, and records the verdict against the source row.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { adminEmitEvents } from "@/modules/steward/lib/admin-emit";
import { assertSnapshotReader } from "./guards";

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export const verifySourceFingerprint = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { sourceId: string }) => {
    if (!input?.sourceId) throw new Error("sourceId required");
    return { sourceId: input.sourceId };
  })
  .handler(async ({ data, context }) => {
    // Preserved snapshots are staff-only; refuse before any read or write.
    assertSnapshotReader(await context.supabase.rpc("is_staff", { _user_id: context.userId }));

    const { data: source, error } = await context.supabase
      .from("research_sources")
      .select("id, mission_id, url, content_hash, snapshot_path, byte_size")
      .eq("id", data.sourceId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!source) throw new Error("Source not found.");

    const now = new Date().toISOString();

    const fail = async (status: "missing_snapshot" | "mismatch", observed: string | null, reason: string) => {
      await context.supabase
        .from("research_sources")
        .update({
          fingerprint_status: status,
          fingerprint_observed: observed,
          fingerprint_verified_at: now,
        })
        .eq("id", source.id);
      await adminEmitEvents(
        {
          name: "research.source.fingerprint_mismatch",
          pillar: "steward",
          cellKind: "research_source",
          cellId: source.id,
          payload: { status, expected: source.content_hash, observed, reason },
        },
        { actorUserId: context.userId },
      );
      return { status, expected: source.content_hash, observed, verifiedAt: now, reason };
    };

    if (!source.snapshot_path || !source.content_hash) {
      return await fail("missing_snapshot", null, "No preserved snapshot or recorded fingerprint exists for this source.");
    }

    // Read with the caller's own access so storage rules, not this code, decide.
    const { data: blob, error: dlError } = await context.supabase.storage
      .from("research-snapshots")
      .download(source.snapshot_path);
    if (dlError || !blob) {
      return await fail("missing_snapshot", null, "Snapshot could not be read from preservation storage.");
    }

    const text = await blob.text();
    const observed = await sha256Hex(text);
    if (observed !== source.content_hash) {
      return await fail("mismatch", observed, "Preserved snapshot no longer matches the fingerprint recorded at retrieval.");
    }

    await context.supabase
      .from("research_sources")
      .update({
        fingerprint_status: "verified",
        fingerprint_observed: observed,
        fingerprint_verified_at: now,
        byte_size: text.length,
      })
      .eq("id", source.id);

    await adminEmitEvents(
      {
        name: "research.source.fingerprint_verified",
        pillar: "steward",
        cellKind: "research_source",
        cellId: source.id,
        payload: { hash: observed, bytes: text.length },
      },
      { actorUserId: context.userId },
    );

    return {
      status: "verified" as const,
      expected: source.content_hash,
      observed,
      verifiedAt: now,
      reason: "Preserved snapshot matches the fingerprint recorded at retrieval.",
    };
  });
