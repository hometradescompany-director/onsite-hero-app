# Restore quote acceptance: deliver the verification code

## Confirmed problem

The customer quote portal asks for a 6-digit code that nothing delivers.

- `portal_issue_otp` generates the code, stores only its SHA-256 hash, and returns just an expiry. The plaintext is discarded inside the database function.
- `issuePortalOtp` no longer returns the code to the caller.
- The accept dialog's dev-code display was removed.
- There is no email sender: no email domain is configured for this project and nothing in the portal path dispatches a message.

Result: a customer with a quote link cannot accept or decline, so quotes cannot be won through the portal. This is a real break, not a false positive.

Important: the missing code display is not a bug to undo. Returning the code to the browser is exactly the leak that was closed by a security fix, and re-adding it would let anyone holding the quote link accept on the customer's behalf. The fix is to deliver the code, not to reveal it.

## Two-part fix

### Part 1 — unblock acceptance now (staff-relayed code)

Keeps the code out of the customer's browser while making acceptance possible today.

- Add a staff-only, short-lived view of the pending code: the issuing function records the plaintext alongside the existing hash in a column readable only by staff, cleared on use and expiry (15 minutes, unchanged).
- Surface it on the staff quote detail page: when a customer requests a code, the quote shows "Verification code requested — 482913, expires in 14:32", with the requesting email.
- The customer-facing dialog gains honest copy and a path forward: "We've sent your code request to the team — if it doesn't arrive, call us on <number>." No code is ever rendered in the portal.
- Every code issue and use continues to emit its event to the spine, so the audit trail is unchanged.

This makes the portal usable immediately for phone-confirmed acceptances, which is how most residential quotes are confirmed anyway.

### Part 2 — automatic email delivery (needs your domain)

Once a sender domain you own is connected:

- Set up the email infrastructure and an app email template for the verification code, branded to the portal.
- The issuing server function enqueues that email to the address the customer entered, with the code, the quote number and the expiry.
- The staff-visible code from Part 1 stays as the fallback for customers who don't receive the email, and its storage window can then be shortened.

Part 2 cannot start until an email domain is configured — that step needs you to nominate a domain you own.

## Technical notes

- Migration: add a nullable `code_plain text` and `issued_by_email` handling to `portal_otp_challenges`, written by `portal_issue_otp`, nulled by `portal_accept_quote` / `portal_decline_quote` on consumption. Staff read it through a new staff-only function guarded by `is_staff(auth.uid())`; anon and authenticated keep no direct table access, and the portal RPCs continue to return only the expiry.
- A cleanup predicate ensures expired challenges expose nothing: the staff read filters on `expires_at > now() AND consumed_at IS NULL`.
- Client: `QuoteDialogs.tsx` accept/decline copy updated; no code rendering. Staff quote detail (`_app.quotes.$id.tsx`) gains the pending-code card behind the existing permission gate.
- No change to the hash comparison in `portal_accept_quote` — verification logic is untouched.
- Part 2 uses Lovable's built-in email infrastructure and an app email template, not a third-party provider.

## What I need from you

Do you want Part 1 built now as the interim unblock, and do you have a domain you own for the email step?
