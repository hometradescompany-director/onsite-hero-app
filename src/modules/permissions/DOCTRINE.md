# Mr Permissions — Doctrine

Mr Permissions is the single authority for access control in HTC Hub.

## Rules

1. **No module owns its own permission logic.** Every protected action must
   call the permission service (`can` / `requirePermission`) before it runs.
2. **Every action asks one question:** *"Can this actor perform this action
   on this entity?"* — resolved as `actor → role → permission → action →
   entity → scope → approval → steward event`.
3. **AI agents are actors, not exceptions.** `ai_agent` is a first-class role
   with its own row in `user_roles`. It may suggest freely, but write actions
   (`quote.send`, `invoice.send`, `material.update_cost`, `sop.update`,
   `customer.archive`, `ai_agent.execute`) require an approval.
4. **Denied actions must explain why.** The service returns
   `{ allowed, requires_approval, reason }`; UI must surface the reason
   ("You do not have permission to send invoices.",
   "Approval required from owner.").
5. **High-impact actions require approval.** Marked by `requires_approval`
   on the permission row, or overridden per role in `role_permissions`.
   The action is recorded in `approval_requests` and blocked until an
   owner/admin decides.
6. **Permissions are scoped, audited, and evented.** `user_roles` may carry
   a `scope_type`/`scope_id` (e.g. installer on job X). Every check may
   append to `permission_checks`. Every decision emits a Steward event
   (`permission.checked`, `permission.denied`, `approval.requested`,
   `approval.approved`, `approval.rejected`, `role.assigned`, …).
7. **Owner override.** `owner` is always allowed and never needs approval.

## Files

- `lib/permissions.functions.ts` — server functions (`can`,
  `requirePermission`, `requestApproval`, `approveRequest`,
  `rejectRequest`, listers, `explainPermissionDecision`).
- `hooks/usePermission.ts` — client hook for gating buttons.
- `components/PermissionGate.tsx` — declarative gate around actions.
- Admin UI: `/more/permissions` (Roles · Matrix · Assignments · Approvals ·
  Audit · AI Settings).

## Do not

- Do not scatter role checks inside route files.
- Do not silently allow AI writes.
- Do not delete permissions rows; toggle `is_active` instead.
- Do not add per-module approval logic — extend the catalog.
