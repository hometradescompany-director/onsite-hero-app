// Founding registry reader for the Holons screen.
//
// The registry is loaded here, on the server, for signed-in staff only. The
// screen receives it after that check and never carries it in its own code.
import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireStaffReader, type StaffGateContext } from "@/modules/companions/registry/staff-gate";
import type { HolonSector, HolonTemplate } from "./sectors";

export type HolonRegistryView = {
  templates: HolonTemplate[];
  sectors: HolonSector[];
  firstCohortKeys: string[];
};

export const listHolonTemplates = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<HolonRegistryView> => {
    await requireStaffReader(context as StaffGateContext);
    setResponseHeader("Cache-Control", "private, no-store");
    const { HOLON_SECTORS, HOLON_TEMPLATES } = await import("@/modules/holons/taxonomy");
    const { FIRST_COMMERCIAL_COHORT_KEYS } = await import("@/modules/holons/founding");
    return {
      templates: HOLON_TEMPLATES.map((t) => ({ ...t })),
      sectors: HOLON_SECTORS.map((s) => ({ ...s })),
      firstCohortKeys: [...FIRST_COMMERCIAL_COHORT_KEYS],
    };
  });
