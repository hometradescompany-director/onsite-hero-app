// Diamond's server-fixed targets. Every action that makes the server contact
// an address goes through here, so a caller can never point it elsewhere.

const ATLAS_PROJECT_ID = "d387b620-9214-499c-9e87-1890a12131ad";

export const ATLAS_ONLY_MESSAGE = "Diamond only assesses Atlas's own published or preview addresses.";

/** Atlas's own domain and its Lovable preview/published hosts. */
export function isAtlasOwnHost(host: string): boolean {
  const h = host.toLowerCase();
  if (h === "endless-technologies.tech" || h === "www.endless-technologies.tech" || h === "endless-technologies-tech.lovable.app") return true;
  return (
    /^[a-z0-9-]+\.(lovable\.app|lovableproject\.com)$/.test(h) && h.split(".")[0]!.includes(ATLAS_PROJECT_ID)
  );
}

/** Returns the https origin of an Atlas-owned address, or throws. */
export function parseAtlasOwnOrigin(input: unknown): string {
  let url: URL;
  try {
    url = new URL(typeof input === "string" ? input : "");
  } catch {
    throw new Error(ATLAS_ONLY_MESSAGE);
  }
  if (url.protocol !== "https:" || url.port !== "" || url.username || url.password || !isAtlasOwnHost(url.hostname)) {
    throw new Error(ATLAS_ONLY_MESSAGE);
  }
  return url.origin;
}
