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

const GATEWAY = "https://connector-gateway.lovable.dev/google_maps";

const Input = z.object({
  address: z.string().trim().min(6).max(300),
  size: z.enum(["hero", "twin"]).optional(),
});

export type PropertyHero =
  | { available: true; dataUrl: string; panoId: string | null }
  | { available: false; reason: "no_imagery" | "invalid_address" | "unavailable" };

export const getPropertyStreetViewHero = createServerFn({ method: "POST" })
  .inputValidator((raw: { address: string; size?: "hero" | "twin" }) => Input.parse(raw))
  .handler(async ({ data }): Promise<PropertyHero> => {
    const lovableKey = process.env["LOVABLE_API_KEY"];
    const mapsKey = process.env["GOOGLE_MAPS_API_KEY"];
    if (!lovableKey || !mapsKey) return { available: false, reason: "unavailable" };

    const headers = {
      Authorization: `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": mapsKey,
    };
    const size = data.size === "twin" ? "640x800" : "640x400";
    const location = encodeURIComponent(data.address);

    try {
      // 1. Metadata probe — free, tells us whether imagery exists at all.
      const metaRes = await fetch(
        `${GATEWAY}/maps/api/streetview/metadata?size=${size}&location=${location}&source=outdoor`,
        { headers },
      );
      const metaBody = await metaRes.text();
      if (!metaRes.ok) {
        console.error(`[street-view] metadata failed [${metaRes.status}]: ${metaBody}`);
        return { available: false, reason: "unavailable" };
      }
      const meta = JSON.parse(metaBody) as { status?: string; pano_id?: string };
      if (meta.status === "ZERO_RESULTS") return { available: false, reason: "no_imagery" };
      if (meta.status === "NOT_FOUND") return { available: false, reason: "invalid_address" };
      if (meta.status !== "OK") {
        console.error(`[street-view] metadata status ${meta.status}: ${metaBody}`);
        return { available: false, reason: "unavailable" };
      }

      // 2. Fetch the image itself and inline it — keeps the API key server-side.
      const imgRes = await fetch(
        `${GATEWAY}/maps/api/streetview?size=${size}&location=${location}&fov=80&pitch=8&source=outdoor&return_error_code=true`,
        { headers },
      );
      if (!imgRes.ok) {
        console.error(`[street-view] image failed [${imgRes.status}]: ${await imgRes.text()}`);
        return { available: false, reason: imgRes.status === 404 ? "no_imagery" : "unavailable" };
      }
      const buf = new Uint8Array(await imgRes.arrayBuffer());
      if (buf.byteLength < 1024) return { available: false, reason: "no_imagery" };
      let binary = "";
      for (let i = 0; i < buf.length; i++) binary += String.fromCharCode(buf[i]!);
      const b64 = btoa(binary);
      return { available: true, dataUrl: `data:image/jpeg;base64,${b64}`, panoId: meta.pano_id ?? null };
    } catch (e) {
      console.error("[street-view] unexpected failure", (e as Error).message);
      return { available: false, reason: "unavailable" };
    }
  });
