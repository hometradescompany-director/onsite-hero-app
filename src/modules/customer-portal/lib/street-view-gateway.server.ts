// Street View lookup through the Google Maps connector. Server-only, and
// reachable only from the staff generation path — never from a portal link.
import type { HeroLookup, HeroSize } from "./street-view-cache";

const GATEWAY = "https://connector-gateway.lovable.dev/google_maps";

export async function lookupStreetView(
  address: string,
  heroSize: HeroSize,
  claimPaid: () => Promise<boolean>,
): Promise<HeroLookup> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const mapsKey = process.env["GOOGLE_MAPS_API_KEY"];
  if (!lovableKey || !mapsKey) return { available: false, reason: "unavailable" };
  const headers = { Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": mapsKey };
  const size = heroSize === "twin" ? "640x800" : "640x400";
  const location = encodeURIComponent(address.trim().slice(0, 300));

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

  // The paid request is made at most once per property, size and address, ever.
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
}
