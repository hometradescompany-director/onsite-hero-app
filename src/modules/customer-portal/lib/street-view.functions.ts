// Street View property hero.
//
// Bounded scope: given a property address, return a Street View Static image
// (as a data URL) for use as the portal hero. Returns { available: false }
// for missing imagery, invalid addresses, or an unavailable/unauthorised API
// so the caller can render the branded SVG fallback.
//
// Gateway-backed Google Maps Platform connector — never calls Google directly.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { addressFingerprint, heroCachePath, loadCachedHero, type HeroLookup } from "./street-view-cache";

const GATEWAY = "https://connector-gateway.lovable.dev/google_maps";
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
    const lovableKey = process.env["LOVABLE_API_KEY"];
    const mapsKey = process.env["GOOGLE_MAPS_API_KEY"];
    if (!lovableKey || !mapsKey) return { available: false, reason: "unavailable" };

    // Verify the customer portal token server-side and derive the address from
    // the portal record — never accept an arbitrary address from the caller.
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

    const headers = {
      Authorization: `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": mapsKey,
    };
    const size = data.size === "twin" ? "640x800" : "640x400";
    const location = encodeURIComponent(derivedAddress.trim().slice(0, 300));

    // One stored image per property, size and address: a portal link is not a
    // sign-in, so repeat visits must never repeat the paid request.
    const ownerKey = primary?.id ? `property-${primary.id}` : `customer-${portalHome.customer?.id ?? ""}`;
    let cachePath: string;
    try {
      cachePath = heroCachePath(ownerKey, data.size === "twin" ? "twin" : "hero", await addressFingerprint(derivedAddress));
    } catch {
      return { available: false, reason: "unavailable" };
    }
    const bucket = supabaseAdmin.storage.from(CACHE_BUCKET);

    const fetchImage = async (claimPaid: () => Promise<boolean>): Promise<HeroLookup> => {
      // 1. Metadata probe: free, tells us whether imagery exists at all.
      const metaRes = await fetch(
        `${GATEWAY}/maps/api/streetview/metadata?size=${size}&location=${location}&source=outdoor`,
        { headers },
      );
      if (!metaRes.ok) {
        console.error(`[street-view] metadata failed [${metaRes.status}]`);
        return { available: false, reason: "unavailable" };
      }
      const meta = (await metaRes.json()) as { status?: string; pano_id?: string };
      if (meta.status === "ZERO_RESULTS") return { available: false, reason: "no_imagery" };
      if (meta.status === "NOT_FOUND") return { available: false, reason: "invalid_address" };
      if (meta.status !== "OK") {
        console.error(`[street-view] metadata status ${meta.status}`);
        return { available: false, reason: "unavailable" };
      }

      // The paid request is made at most once per property, size and address,
      // ever: a portal link is not a sign-in, so it cannot repeat the charge
      // even when an earlier attempt failed or two visits arrive together.
      if (!(await claimPaid())) return { available: false, reason: "unavailable" };

      // 2. Fetch the image itself: keeps the API key server-side.
      const imgRes = await fetch(
        `${GATEWAY}/maps/api/streetview?size=${size}&location=${location}&fov=80&pitch=8&source=outdoor&return_error_code=true`,
        { headers },
      );
      if (!imgRes.ok) {
        console.error(`[street-view] image failed [${imgRes.status}]`);
        return { available: false, reason: imgRes.status === 404 ? "no_imagery" : "unavailable" };
      }
      const bytes = new Uint8Array(await imgRes.arrayBuffer());
      if (bytes.byteLength < 1024) return { available: false, reason: "no_imagery" };
      return { available: true, bytes, panoId: meta.pano_id ?? null };
    };

    try {
      const result = await loadCachedHero(cachePath, {
        read: async (path) => {
          const { data: blob, error } = await bucket.download(path);
          if (error || !blob) return null;
          return new Uint8Array(await blob.arrayBuffer());
        },
        write: async (path, bytes) => {
          const { error } = await bucket.upload(path, bytes, { contentType: "image/jpeg", upsert: true });
          return !error;
        },
        claim: async (path) => {
          // upsert: false makes the marker a one-time claim; an existing marker fails.
          const { error } = await bucket.upload(path, new Uint8Array([1]), { contentType: "application/octet-stream", upsert: false });
          return !error;
        },
        fetchImage,
      });
      if (!result.available) return result;
      return { available: true, dataUrl: toDataUrl(result.bytes), panoId: result.panoId };
    } catch (e) {
      console.error("[street-view] unexpected failure", (e as Error).message);
      return { available: false, reason: "unavailable" };
    }
  });
