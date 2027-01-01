// Steward — canonical event-name registry.
//
// Single source of truth for "known" event names. Producers may emit
// anything (registry drift is intentional during fast iteration), but
// unknown names trigger a console warning so we notice when a new flow
// has been added without being documented here.
//
// When you add an emission in code, add the name here too. Tools that
// subscribe to events (Intelligence, automations, Communications linker)
// match on these strings; renaming any of them is a breaking change.

export const KNOWN_EVENT_NAMES: ReadonlyArray<string> = [
  // ---- Customers
  "customer.created",
  "customer.updated",
  "customer.deleted",
  // ---- Leads / Strategy
  "lead.created",
  "lead.stage_changed",
  "lead.deleted",
  "ip_item.promoted_to_service",
  // ---- Quotes
  "quote.created",
  "quote.sent",
  "quote.accepted",
  "quote.declined",
  "quote.deleted",
  // ---- Jobs
  "job.created",
  "job.scheduled",
  "job.started",
  "job.completed",
  "job.status_changed",
  "job.deleted",
  // ---- Money
  "deposit.received",
  "invoice.issued",
  "invoice.payment_received",
  "invoice.paid",
  // ---- Documents (intake)
  "document.uploaded",
  "document.extracted",
  "document.committed",
  // ---- Suppliers & materials
  "supplier.added",
  "supplier.contacted",
  "material.ordered",
  // ---- Property cell
  "property.created",
  "property.updated",
  "property.linked_customer",
  "property.owner_changed",
  "property.health_updated",
  "property.document_attached",
  "property.asset_added",
  "property.asset_updated",
  "property.asset_removed",
  // ---- Communications
  "communication.sms.sent",
  "communication.sms.received",
  "communication.email.send_requested",
  "communication.email.sent",
  "communication.email.received",
  "communication.call.logged",
  "communication.batch.imported",
  "communication.linked",
  // ---- Engineering evidence (reports read from the mailbox, operator-approved)
  "engineering.signal.received",
  // ---- Generic messaging (legacy)
  "message.sent",
  "message.received",
  // ---- Message envelope v1 (admission and independently attested receipts)
  "message.envelope.admitted",
  "message.receipt.accepted",
  "message.receipt.delivered",
  "message.receipt.observed",
  "message.receipt.acted",
  // ---- People
  "employee.added",
  // ---- Cost review / price impact
  "quote.price_warning_created",
  "quote.recalculated",
  "quote.snapshot_preserved",
  "quote.duplicated_with_current_pricing",
  "cost.impact_reviewed",
  "margin.warning_created",
  // ---- Universal entity-core (notes, attachments, relationships)
  "note.created",
  "note.updated",
  "note.deleted",
  "attachment.created",
  "attachment.updated",
  "attachment.deleted",
  "relationship.linked",
  "relationship.unlinked",
  "relationship.updated",
  "entity.manual_created",
  "entity.manual_updated",
  "entity.merged",
  // ---- Mr Permissions
  "permission.checked",
  "permission.denied",
  "role.created",
  "role.updated",
  "role.assigned",
  "role.removed",
  "approval.requested",
  "approval.approved",
  "approval.rejected",
  "ai.action_blocked",
  "ai.action_approved",
  // ---- Portal quote (Phase 2)
  "quote.portal_published",
  "quote.portal_viewed",
  "quote.option_selected_by_customer",
  "quote.change_requested",
  "quote.snapshot_locked",
  "quote.revision_created",
  // ---- Portal access audit
  "portal.photos_accessed",
  "portal.otp_issued",
  "portal.otp_pending_viewed",
  "portal.otp_accept_succeeded",
  "portal.otp_accept_failed",
  // ---- Registry Framework
  "registry.defined",
  "registry.promoted",
  "registry.provenance_recorded",
  "registry.subscription_changed",
  "registry.doctrine_violation_detected",
  // ---- Devices
  "device.registered",
  "device.trusted",
  "device.revoked",
  "device.updated",
  "device.seen",
  "device.stale",
  "device.silent",
  "device.alert.raised",
  // ---- Cloud
  "cloud.integration.enabled",
  "cloud.integration.disabled",
  "cloud.integration.tested",
  "cloud.budget.updated",
  "cloud.budget.exceeded",
  "cloud.call.recorded",
  "cloud.call.refused",
  // ---- Manual hosted CI (existing operator integration; never a schedule)
  "ci.gitlab.claimed",
  "ci.gitlab.observed",
  // ---- Provider credential registry (references + fingerprints only)
  "secret.provider_key.saved",
  "credential.binding.registered",
  "credential.binding.superseded",
  "credential.binding.revoked",
  // ---- Cosmos
  "cosmos.denial.alert.raised",

  // ---- Companion hall (entity register)
  "entity.hall_state_changed",
  "entity.hall_bulk_changed",
  "entity.culture_imported",
  "entity.wave_scheduled",
  "entity.wave_cancelled",
  "entity.wave_released",
  "entity.continuity_prepopulated",


  // ---- Self-provenance (historical reconstruction, never native witness)
  "self_provenance.historical_transition_recorded",
  "self_provenance.historical_ingestion_run",
  "self_provenance.chat_turn_captured",

  // ---- System
  "system.boot",

  "system.error",
];

const KNOWN_SET: ReadonlySet<string> = new Set(KNOWN_EVENT_NAMES);

export function isKnownEventName(name: string): boolean {
  return KNOWN_SET.has(name);
}
