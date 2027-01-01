# Commercial hub provisioning — cohort 100

The existing 187-template Holon taxonomy (seed 2026-08-29) owns occupational
identity. The first twenty keys retain their original commercial cohort
ordering. The commercial provisioner selects one hundred named source identities,
with no renumbering or maturity promotion. These are **onboarding profiles**,
not one hundred newly deployed, autonomous industry products or tenant instances.

## Shared infrastructure

- Public offer catalogue: existing landing page request form, and the Hub Registry under More.
- Intake: existing validated Atlas access request server function and
  `atlas_access_requests` storage. An allowlisted commercial profile annotates
  the existing message with a server-bound routing label; no schema change.
  Free text (including the annotation) is not an authorization claim.
- Operator intake: existing owner/admin access request inbox, under caller RLS.
- Existing commercial workspaces: Leads, Communications, Services, Quotes and
  Invoices. Their existing contracts, data ownership and access controls remain
  unchanged. These are source route references; no tenant access, automatic lead
  conversion, payment or provider activation is asserted.
- Witness: existing access-request insertion trigger and canonical
  `atlas.access_requested` event; no duplicate event writer, no PII in the
  event payload, no production receipt claimed by the local test.
- Pricing and commercial terms are agreed by the operator after review; none
  are invented. Domain-specific professional services and regulated workflows
  stay gated. Education and healthcare offers are business intake only.

## Acceptance and activation

For each profile, the deterministic provisioner checks source identity and
sector, retains ancestry, and sets `pending-owner-review`. The public
projection contains exactly four display/selection fields. Unknown profiles,
overlong annotated requests and missing trusted resolvers fail before storage.
The existing generic access request path remains unchanged. Existing honeypot
and storage-before-email behavior are preserved.

Run:

```sh
bunx vitest run src/modules/holons/__tests__/commercial-provisioner.test.ts src/lib/__tests__/atlas-access-request.test.ts
```

The suite simulates all 100 requests; it performs no real database writes,
notifications, payments or provider calls. CI must pass on the exact revision.
After deployment via the approved existing release process, verify the live
catalogue and one operator-authorized test request through the existing inbox
and persisted Witness event. Only then claim live intake commissioning. Before
customer activation, verify tenant boundaries/identity, scope and commercial
terms, consent/provider configuration, domain requirements and acceptance.
No automatic privileges or Lovable build operation is introduced.
