// Entity Core — universal manual-entry spine.
//
// Every entity page in HTC Hub should reach for these primitives:
//   • NotesPanel          — attach notes to any entity_kind/id
//   • AttachmentsPanel    — attach photos/documents to any entity_kind/id
//   • RelationshipsPanel  — link any entity to any other via entity_relationships
//   • LinkOrCreateDialog  — search-existing-first, then create-new pattern
//
// Backed by three universal tables: entity_notes, entity_attachments,
// entity_relationships. NEVER add bespoke {entity}_notes or {entity}_files
// tables — extend these.
export * from "./types";
export { listNotes, createNote, updateNote, deleteNote } from "./lib/notes.functions";
export {
  listAttachments, createAttachment, deleteAttachment,
} from "./lib/attachments.functions";
export { searchEntities } from "./lib/search.functions";
export {
  findCustomerDuplicates, createCustomer,
  findPropertyDuplicates,
  type DuplicateMatch,
} from "./lib/entities.functions";
export { mergeCustomers, type MergeResult } from "./lib/merge.functions";
export { NotesPanel } from "./components/NotesPanel";
export { AttachmentsPanel } from "./components/AttachmentsPanel";
export { RelationshipsPanel } from "./components/RelationshipsPanel";
export { LinkOrCreateDialog } from "./components/LinkOrCreateDialog";

