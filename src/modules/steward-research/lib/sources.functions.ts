// Steward Research — source registration through the guarded fetch adapter.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { adminEmitEvents } from "@/modules/steward/lib/admin-emit";
import { assertRunActive } from "./guards";

export const registerSource = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { missionId: string; url: string; publisher?: string }) => {
    if (!input?.missionId) throw new Error("missionId required");
    if (!input?.url?.trim()) throw new Error("A URL is required.");
    return { missionId: input.missionId, url: input.url.trim(), publisher: input.publisher?.trim() || null };
  })
  .handler(async ({ data, context }) => {
    // Outbound retrieval is a staff/researcher capability, never any signed-in user.
    const [staff, researcher] = await Promise.all([
      context.supabase.rpc("is_staff", { _user_id: context.userId }),
      context.supabase.rpc("is_researcher", { _user_id: context.userId }),
    ]);
    if (!((!staff.error && staff.data === true) || (!researcher.error && researcher.data === true))) {
      throw new Error("Forbidden: staff or researcher access is required.");
    }
    // A paused run performs no retrieval.
    const { data: run } = await context.supabase
      .from("research_runs")
      .select("id, paused")
      .eq("mission_id", data.missionId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    // The mission must be visible to the caller; no visible run means no retrieval or snapshot write.
    if (!run) throw new Error("No visible research run exists for this mission.");
    assertRunActive(run, "Resume before retrieving sources.");

    const { fetchSource, extractTitle } = await import("./fetch-adapter.server");
    const { assessEligibility } = await import("./eligibility");
    const { redirectHopEvents } = await import("./redirect-audit");
    const { isAllowedResearchSourceHost } = await import("./source-host-allowlist");
    // The server, not the caller, decides which hosts may be contacted; the
    // rule applies to the address given and to every redirect it leads to.
    const result = await fetchSource(data.url, { admitHost: isAllowedResearchSourceHost });

    // Every hop — followed or refused — is auditable, before any other outcome
    // is recorded.
    const hopEvents = redirectHopEvents(data.missionId, data.url, result.hops);
    if (hopEvents.length) {
      await adminEmitEvents(hopEvents, { actorUserId: context.userId });
    }

    if (!result.ok || !result.hash) {
      await adminEmitEvents(
        { name: "research.source.fetch_failed", pillar: "steward", cellKind: "research_mission", cellId: data.missionId, payload: { url: data.url, error: result.error ?? `HTTP ${result.status}` } },
        { actorUserId: context.userId },
      );
      // No row is created for a failed retrieval.
      throw new Error(result.error ?? `Retrieval failed with HTTP ${result.status}.`);
    }

    // Format + licensing gate. Ineligible evidence is never preserved.
    const verdict = assessEligibility({
      contentType: result.contentType,
      url: result.finalUrl ?? data.url,
      linkHeader: result.linkHeader,
      body: result.text,
      httpStatus: result.status,
    });
    if (verdict.eligibility === "ineligible") {
      await adminEmitEvents(
        {
          name: "research.source.refused",
          pillar: "steward",
          cellKind: "research_mission",
          cellId: data.missionId,
          payload: { url: data.url, formatKind: verdict.formatKind, reason: verdict.reason },
        },
        { actorUserId: context.userId },
      );
      throw new Error(`Ineligible evidence. ${verdict.reason}`);
    }

    // Preservation storage is staff-only. The snapshot is written with the
    // caller's own access so storage rules decide; a source registered by a
    // non-staff researcher carries no preserved snapshot.
    let snapshotPath: string | null = `${data.missionId}/${result.hash}.txt`;
    try {
      const { error: uploadError } = await context.supabase.storage
        .from("research-snapshots")
        .upload(snapshotPath, new Blob([result.text ?? ""], { type: "text/plain" }), { upsert: true });
      if (uploadError) snapshotPath = null;
    } catch (err) {
      console.warn("[research] snapshot upload failed", err);
      snapshotPath = null;
    }

    const { data: row, error } = await context.supabase
      .from("research_sources")
      .upsert(
        {
          mission_id: data.missionId,
          url: data.url,
          title: extractTitle(result.text),
          publisher: data.publisher,
          provenance_mode: "direct_fetch",
          http_status: result.status,
          content_hash: result.hash,
          content_type: result.contentType,
          byte_size: result.bytes,
          snapshot_path: snapshotPath,
          format_kind: verdict.formatKind,
          format_eligible: verdict.formatEligible,
          license_id: verdict.license.id,
          license_url: verdict.license.url,
          license_detected_from: verdict.license.detectedFrom,
          license_eligible: verdict.license.open,
          eligibility: verdict.eligibility,
          eligibility_reason: verdict.reason,
          fingerprint_algo: "sha256",
          fingerprint_status: "unverified",
          fingerprint_observed: null,
          fingerprint_verified_at: null,
          inspected: true,
          retrieved_at: new Date().toISOString(),
          created_by: context.userId,
        },
        { onConflict: "mission_id,content_hash" },
      )
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    await adminEmitEvents(
      { name: "research.source.registered", pillar: "steward", cellKind: "research_source", cellId: row.id, payload: { url: data.url, hash: result.hash, eligibility: verdict.eligibility, licenseId: verdict.license.id, formatKind: verdict.formatKind }, dedupKey: `research.source.registered:${row.id}` },
      { actorUserId: context.userId },
    );
    return { source: row };
  });
