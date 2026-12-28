// Staff gate for the hall readers. Pure: the caller supplies the result of
// the staff check, and only an explicit, error-free `true` passes.

export const STAFF_ONLY_REFUSAL = "Forbidden: staff only.";

export function isExplicitStaff(result: unknown): boolean {
  if (!result || typeof result !== "object") return false;
  const { data, error } = result as { data?: unknown; error?: unknown };
  return (error === null || error === undefined) && data === true;
}
