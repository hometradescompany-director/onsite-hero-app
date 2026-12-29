// Staff gate for the hall readers. Pure: the caller supplies the result of
// the staff check, and only an explicit, error-free `true` passes.

export const STAFF_ONLY_REFUSAL = "Forbidden: staff only.";

export function isExplicitStaff(result: unknown): boolean {
  if (!result || typeof result !== "object") return false;
  const { data, error } = result as { data?: unknown; error?: unknown };
  return (error === null || error === undefined) && data === true;
}

export type StaffGateContext = {
  userId?: unknown;
  supabase: { rpc: (fn: "is_staff", args: { _user_id: string }) => PromiseLike<unknown> };
};

/** Signed-in staff only; a failed or unclear check refuses before any read. */
export async function requireStaffReader(context: StaffGateContext): Promise<void> {
  if (typeof context.userId !== "string" || context.userId.length === 0) throw new Error(STAFF_ONLY_REFUSAL);
  let result: unknown;
  try {
    result = await context.supabase.rpc("is_staff", { _user_id: context.userId });
  } catch {
    throw new Error(STAFF_ONLY_REFUSAL);
  }
  if (!isExplicitStaff(result)) throw new Error(STAFF_ONLY_REFUSAL);
}
