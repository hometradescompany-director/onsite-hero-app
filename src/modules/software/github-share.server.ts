// Software Hub — one-time shareable links for a captured GitHub inspection report.
//
// The link carries no GitHub credential and triggers no probe. It hands out a
// frozen snapshot of a report that was already observed, exactly once, then
// records its own consumption (C17: the path is preserved, not erased).

export const GITHUB_REPORT_SHARES_TABLE = "github_report_shares";

export const SHARE_TTL_HOURS = 24;

export interface MintedShare {
  token: string;
  expiresAt: string;
  focusAccount: string;
}

export type ConsumeOutcome =
  | { kind: "served"; payload: unknown; focusAccount: string }
  | { kind: "not-found" }
  | { kind: "already-consumed"; consumedAt: string }
  | { kind: "expired"; expiresAt: string };

/** URL-safe opaque token. Never stored in plaintext. */
export function generateShareToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function hashShareToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Store a snapshot and return the one-time token (plaintext, shown once). */
export async function mintReportShare(
  admin: any,
  args: { payload: unknown; focusAccount: string; createdBy: string | null },
): Promise<MintedShare> {
  const token = generateShareToken();
  const tokenHash = await hashShareToken(token);
  const expiresAt = new Date(Date.now() + SHARE_TTL_HOURS * 3_600_000).toISOString();

  const { error } = await admin.from(GITHUB_REPORT_SHARES_TABLE).insert({
    token_hash: tokenHash,
    focus_account: args.focusAccount,
    payload: args.payload as Record<string, unknown>,
    created_by: args.createdBy,
    expires_at: expiresAt,
  });
  if (error) throw new Error(`Could not create share link: ${error.message}`);

  return { token, expiresAt, focusAccount: args.focusAccount };
}

/**
 * Redeem a token once. Consumption is claimed by a conditional update, so two
 * simultaneous readers cannot both be served.
 */
export async function consumeReportShare(
  admin: any,
  token: string,
): Promise<ConsumeOutcome> {
  if (!/^[a-f0-9]{64}$/i.test(token)) return { kind: "not-found" };
  const tokenHash = await hashShareToken(token.toLowerCase());

  const { data: row } = await admin
    .from(GITHUB_REPORT_SHARES_TABLE)
    .select("id, payload, focus_account, expires_at, consumed_at")
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (!row) return { kind: "not-found" };
  if (row.consumed_at) return { kind: "already-consumed", consumedAt: row.consumed_at };
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    return { kind: "expired", expiresAt: row.expires_at };
  }

  const { data: claimed } = await admin
    .from(GITHUB_REPORT_SHARES_TABLE)
    .update({ consumed_at: new Date().toISOString(), consumed_note: "downloaded via one-time link" })
    .eq("id", row.id)
    .is("consumed_at", null)
    .select("id")
    .maybeSingle();

  if (!claimed) return { kind: "already-consumed", consumedAt: new Date().toISOString() };
  return { kind: "served", payload: row.payload, focusAccount: row.focus_account };
}
