import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const inspectHeroRelease = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { requireCloudAdmin } = await import("@/modules/cloud/lib/console.server");
    await requireCloudAdmin(context.supabase as never, context.userId);
    const { default: receipt } = await import("../../../docs/evidence/hero-pr6/observation.json");
    const { default: bundle } = await import("../../../docs/evidence/hero-pr6/bundle.json");
    const inspectionId = crypto.randomUUID();
    console.info(JSON.stringify({ event: "release.witness.inspected", release: receipt.identity, inspectionId }));
    const records = receipt.observations;
    const merge = records.find(row => row.key.startsWith("merge/"));
    const editor = records.filter(row => row.key.startsWith("editor/")).at(-1);
    const served = records.find(row => row.key.startsWith("http/"));
    return {
      identity: receipt.identity, author: merge?.author ?? null, merger: merge?.merger ?? null,
      mergedRevision: merge?.revision ?? null, editorRevision: editor?.revision ?? null,
      servedRevision: served?.revision ?? null, httpStatus: served?.status ?? null,
      observedAt: served?.at ?? null, jobCount: records.filter(row => row.key.startsWith("job/")).length,
      digest: bundle.artifacts[0].contentHash, inspectionId,
      source: "https://github.com/hometradescompany-director/onsite-hero-app/blob/31de947da02c8cf0476e89dea902ac6ce97b07e8/docs/evidence/hero-pr6/observation.json",
    };
  });
