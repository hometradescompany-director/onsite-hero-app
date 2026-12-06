# Quote OTP lockout: fix that keeps the lockout counter

## What I checked in the code (editor at dd168ec9, read in this turn)
- `drizzle/migrations/0007_...sql`, `portal_accept_quote`: a wrong code adds 1 to `failed_attempts` (line 108) and then raises an error (110). The 5th wrong attempt and the already-locked case update the row (94, 103) and then raise errors (96, 105). Raising the error undoes those updates, so the lockout is never saved. Confirmed.
- `FOR UPDATE` on the code row (86) is present. Keep it.
- `portal_issue_otp` counts recent codes (25) and then adds a new one with no lock on the quote, so two requests at the same moment could both get past the limit. This is a risk that still needs a test to confirm.
- Permissions (144–145): anon and signed-in users can run issue/accept directly. Pending-code lookup is granted to signed-in users (143).
- Server functions in `quote-portal.functions.ts` run these through the service-role client, so taking away direct anon/signed-in access breaks no current caller.
- `getPendingPortalOtp` checks that the caller is staff, but not that the quote belongs to their organisation. This is a tenant gap.
- `acceptPortalQuote` treats any reply that isn't an error as a success, so it would need changing to read the new structured results.
- The tests named in the assessment only search the migration text. They do not show what the database actually saves.
- Not checked: the functions and permissions actually deployed in the live database.

## Proposed fix (later migration 0008; 0007 stays unchanged)
1. Rewrite `portal_accept_quote` so that a rejected code returns a result instead of raising an error, which lets the database save the change:
   - `invalid_code`: add 1 to the counter and save it.
   - `code_locked`: on the 5th failure or when already at the limit, add 1, mark the code used, clear the plain code, and save.
   - `expired`: no code is waiting. Save nothing.
   - `accepted`: the current single acceptance step stays as it is (snapshot, quote status, two events).
   - Errors in the input token, the quote status or the system still raise errors and undo everything.
2. In `portal_issue_otp`, lock the quote row (`SELECT ... FOR UPDATE` on quotes) before counting, so the limit and "only one active code" hold when requests arrive at once.
3. Permissions: revoke from PUBLIC, anon and signed-in users on `portal_issue_otp`, `portal_accept_quote` and `portal_pending_otp`. Only the service role keeps them.
4. Server: `acceptPortalQuote` handles each result explicitly, and anything other than `accepted` is a refusal. Users only ever see "Verification unsuccessful" or "Request a new code". `getPendingPortalOtp` also requires the quote's organisation to match an organisation the caller is active in (`in_active_org`) before reading the code.

## Regression proof (tests run against a real database, synthetic data only)
These run against a throwaway local Postgres loaded with the minimal schema plus 0007 and 0008, with checks made in a separate connection after each call finishes:
- OTP-01: a wrong code leaves the counter at 1 when read from a new connection.
- OTP-02: after the 5th failure the code is marked used and the plain code is cleared.
- OTP-03: the correct code is refused once the code is locked.
- OTP-04: the correct code accepts the quote once, and a second try fails.
- OTP-05: 10 wrong codes sent at once lose no counts, and at most one acceptance happens.
- OTP-06: requests to issue a code at the same moment stay within the limit and leave one active code.
- OTP-07: `has_function_privilege` is false for anon and signed-in users on all three functions.
- OTP-08: a unit test shows staff from another organisation are refused the pending code.
- OTP-09: a unit test shows each refusal result is never reported as accepted.
- OTP-10: a forced failure when writing the event leaves the quote not accepted and no snapshot behind.
- OTP-11: expired codes and codes replaced by a newer one cannot be used.
- OTP-12: the existing quote guards and policies remain in place after 0008.
The old tests that only search the text stay, but they no longer count as proof.

## Order and rollback
1. Read the live function definitions and permissions first, with no changes.
2. Release the 0008 migration and the server change together.
3. Run the 12 tests, then a fresh deep security scan.
If something goes wrong, block quote acceptance (fail closed) and fix it with a further migration. Never put back the 0007 version or the direct permissions.

## Scope
This applies to the editor only. The main Atlas copy and the reconciliation matrix are unchanged, and the matrix decision stays UNDECIDED until you sign it. Nothing is published.
