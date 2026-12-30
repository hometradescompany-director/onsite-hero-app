// Reserved failure marker: not a success status and never automatically retried.
const PREFIX = "ATLAS_COMMIT_RECOVERY_V1:";
export function commitRecoveryNote(attemptId: string, previous: string | null): string {
  return PREFIX + attemptId + "\n" + (previous ?? "");
}
export function isCommitRecovery(note: unknown): boolean {
  return typeof note === "string" && note.startsWith(PREFIX);
}
export function requireIntakeWrite<T>(
  result: { data: T | null; error: unknown },
  operation: string,
): T {
  if (result.error || result.data == null) throw new Error(operation + " not confirmed");
  return result.data;
}
