// Street View property hero.
//
// Two separate doors:
//  - The customer portal reads the stored copy only. A portal link is not a
//    sign-in, so it never contacts the mapping service and never returns a
//    storage link; a missing image shows the branded illustration.
//  - Signed-in staff may create the stored copy for a property they can read,
//    by an explicit action, at most once per property, size and address.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { addressFingerprint, heroCachePath, readStoredHero } from "./street-view-cache";
import { generateHeroForProperty, type GenerateHeroResult } from "./street-view-generate";

const CACHE_BUCKET = "generated-documents";

function toDataUrl(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return `data:image/jpeg;base64,${btoa(binary)}`;
}

const Input = z.object({
  token: z.string().uuid(),
  size: z.enum(["hero", "twin"]).optional(),
});

export type PropertyHero =
  | { available: true; dataUrl: string; panoId: string | null }
  | { available: false; reason: "no_imagery" | "invalid_address" | "unavailable" };

export const getPropertyStreetViewHero = createServerFn({ method: "POST" })
  .inputValidator((raw: { token: string; size?: "hero" | "twin" }) => Input.parse(raw))
  .handler(async ({ data }): Promise<PropertyHero> => {
    try {
      // Verify the customer portal token server-side and derive the property
      // from the portal record — never accept an address or path from the caller.
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: home, error: portalErr } = await supabaseAdmin.rpc(
        "portal_customer_get" as never,
        { _token: data.token } as never,
      );
      if (portalErr || !home) return { available: false, reason: "unavailable" };

      const portalHome = home as {
        properties?: Array<{ id?: string | null; address_line1?: string | null; suburb?: string | null; state?: string | null; postcode?: string | null; is_primary?: boolean }>;
        customer?: { id?: string | null; address?: string | null };
      };
      const primary = portalHome.properties?.find((p) => p.is_primary) ?? portalHome.properties?.[0];
      const derivedAddress = primary
        ? [primary.address_line1, primary.suburb, primary.state, primary.postcode].filter(Boolean).join(", ")
        : (portalHome.customer?.address ?? "");
      if (!derivedAddress || derivedAddress.trim().length < 6) {
        return { available: false, reason: "invalid_address" };
      }

      // The stored image is addressed by this link's own property (or customer).
      const ownerKey = primary?.id ? `property-${primary.id}` : `customer-${portalHome.customer?.id ?? ""}`;
      const cachePath = heroCachePath(ownerKey, data.size === "twin" ? "twin" : "hero", await addressFingerprint(derivedAddress));
      const bucket = supabaseAdmin.storage.from(CACHE_BUCKET);
      const stored = await readStoredHero(cachePath, async (path) => {
        const { data: blob, error } = await bucket.download(path);
        if (error || !blob) return null;
        return new Uint8Array(await blob.arrayBuffer());
      });
      if (!stored.available) return stored;
      return { available: true, dataUrl: toDataUrl(stored.bytes), panoId: null };
    } catch (e) {
      console.error("[street-view] stored image read failed", (e as Error).message);
      return { available: false, reason: "unavailable" };
    }
  });

const GenerateInput = z.object({
  propertyId: z.string().uuid(),
  size: z.enum(["hero", "twin"]).optional(),
});

/** Staff action: create the stored portal image for one property. */
export const generatePropertyStreetViewHero = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { propertyId: string; size?: "hero" | "twin" }) => GenerateInput.parse(raw))
  .handler(async ({ data, context }): Promise<GenerateHeroResult> => {
    const userId = context.userId;
    if (typeof userId !== "string" || userId.length === 0) return { status: "refused", reason: "not_staff" };
    // Storage is touched only inside the steps below, after the caller's own
    // staff standing and their read of this property have both been confirmed.
    const openBucket = async () => {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      return supabaseAdmin.storage.from(CACHE_BUCKET);
    };
    const result = await generateHeroForProperty(data.propertyId, data.size === "twin" ? "twin" : "hero", {
      checkStaff: async () => context.supabase.rpc("is_staff", { _user_id: userId }),
      loadProperty: async (id) =>
        context.supabase
          .from("properties")
          .select("id, address_line1, suburb, state, postcode")
          .eq("id", id)
          .maybeSingle(),
      read: async (path) => {
        const { data: blob, error } = await (await openBucket()).download(path);
        if (error || !blob) return null;
        return new Uint8Array(await blob.arrayBuffer());
      },
      write: async (path, bytes) => {
        const { error } = await (await openBucket()).upload(path, bytes, { contentType: "image/jpeg", upsert: true });
        return !error;
      },
      claim: async (path) => {
        // upsert: false makes the marker a one-time claim; an existing marker fails.
        const { error } = await (await openBucket()).upload(path, new Uint8Array([1]), {
          contentType: "application/octet-stream",
          upsert: false,
        });
        return !error;
      },
      lookup: async (address, size, claimPaid) => {
        const { lookupStreetView } = await import("./street-view-gateway.server");
        return lookupStreetView(address, size, claimPaid);
      },
    });
    console.info(`[street-view] staff generation ${result.status} property=${data.propertyId} by=${userId}`);
    return result;
  });

