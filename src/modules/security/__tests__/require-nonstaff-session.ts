/** A successful empty result is valid for the dedicated role-less account. */
export async function requireNonstaffSession(response: Response): Promise<void> {
  if (!response.ok) {
    throw new Error(`Non-staff role lookup failed (HTTP ${response.status})`);
  }
  const rows: unknown = await response.json();
  if (!Array.isArray(rows) || !rows.every((row) => row?.role === "user")) {
    throw new Error(
      "Expected a role-less or user-only session. Check the test account and role response.",
    );
  }
}
