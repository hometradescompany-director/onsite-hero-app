// Atlas Genome summary for the Campaign Identities screen.
//
// The genome is derived from the founding Holon registry, which stays on the
// server: signed-in staff receive the counts and invariants only.
import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireStaffReader, type StaffGateContext } from "@/modules/companions/registry/staff-gate";

export type AtlasGenomeSummary = {
  schema: string;
  summary: { products: number; campaigns: number; holonTemplates: number; typedAbsences: number };
  invariants: string[];
};

export const getAtlasGenomeSummary = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AtlasGenomeSummary> => {
    await requireStaffReader(context as StaffGateContext);
    setResponseHeader("Cache-Control", "private, no-store");
    const { ATLAS_GENOME_INVARIANTS, buildAtlasGenome } = await import("@/modules/software/genome");
    const genome = buildAtlasGenome();
    return { schema: genome.schema, summary: { ...genome.summary }, invariants: [...ATLAS_GENOME_INVARIANTS] };
  });
