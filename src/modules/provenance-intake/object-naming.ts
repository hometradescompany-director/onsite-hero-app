// Atlas provenance intake — deterministic, collision-resistant custody names.
//
// The GCS object name is a *handle*, not an identity. The Drive file id and the
// original name remain in the manifest exactly as the source reported them.

const UNSAFE = /[^A-Za-z0-9._-]+/g;

/** Storage-layout safe name: `<driveFileId>__<sanitized-original>`. */
export function custodyFilename(sourceFileId: string, originalName: string): string {
  const id = sourceFileId.replace(UNSAFE, "-").slice(0, 64) || "unknown-id";
  let base = originalName.normalize("NFKD").replace(UNSAFE, "_").replace(/^[._-]+/, "");
  base = base.replace(/\.{2,}/g, ".");
  if (base.length === 0) base = "unnamed";
  // storage-layout allows 180 chars; keep the tail (extension) when trimming.
  const budget = 180 - id.length - 2;
  if (base.length > budget) base = base.slice(base.length - budget);
  return `${id}__${base}`;
}
