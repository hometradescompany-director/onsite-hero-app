// Customer portal photo delivery.
//
// Photos are never handed out as standalone links. Every image request
// presents the portal link's credential and is checked again, so rotating or
// revoking the link stops photo access at once.

export type PortalPhotoRow = { id: string; storage_path: string };

export interface PortalPhotoDeps {
  /** Rows the credential may see right now; null when the credential is not valid. */
  listPhotos: (token: string) => Promise<PortalPhotoRow[] | null>;
  download: (storagePath: string) => Promise<Blob | null>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** The same-origin address the gallery uses for one photo. */
export function portalPhotoUrl(token: string, photoId: string): string {
  return `/api/public/portal-photo/${encodeURIComponent(token)}/${encodeURIComponent(photoId)}`;
}

/**
 * Returns the image only when the credential is valid now and the photo is
 * one of that customer's. Anything else returns null without touching storage.
 */
export async function loadPortalPhoto(
  input: { token: string; photoId: string },
  deps: PortalPhotoDeps,
): Promise<Blob | null> {
  if (!UUID.test(input.token) || !UUID.test(input.photoId)) return null;
  const rows = await deps.listPhotos(input.token);
  if (!rows) return null;
  const row = rows.find((r) => r.id === input.photoId);
  if (!row?.storage_path) return null;
  return deps.download(row.storage_path);
}
