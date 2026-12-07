// Native CRUD scaffold — SYNTHETIC, editor-local demo state only.
// Never persisted server-side; never reads customer data. Reversible: delete this module + its route.
export type DemoRecord = { id: string; title: string; note: string; updatedAt: string };
export type DemoAction =
  | { type: "create"; record: DemoRecord }
  | { type: "update"; id: string; title: string; note: string; at: string }
  | { type: "delete"; id: string }
  | { type: "reset" };

export const DEMO_STORAGE_KEY = "atlas.native-crud.synthetic.v1";
export const TITLE_MAX = 80;
export const NOTE_MAX = 500;

export function validateDraft(title: string, note: string): string[] {
  const errors: string[] = [];
  const t = title.trim();
  if (!t) errors.push("Title is required.");
  if (t.length > TITLE_MAX) errors.push(`Title must be ${TITLE_MAX} characters or fewer.`);
  if (note.length > NOTE_MAX) errors.push(`Note must be ${NOTE_MAX} characters or fewer.`);
  return errors;
}

export function demoReducer(state: DemoRecord[], action: DemoAction): DemoRecord[] {
  switch (action.type) {
    case "create":
      if (validateDraft(action.record.title, action.record.note).length) return state;
      if (state.some((r) => r.id === action.record.id)) return state;
      return [{ ...action.record, title: action.record.title.trim() }, ...state];
    case "update":
      if (validateDraft(action.title, action.note).length) return state;
      return state.map((r) =>
        r.id === action.id ? { ...r, title: action.title.trim(), note: action.note, updatedAt: action.at } : r,
      );
    case "delete":
      return state.filter((r) => r.id !== action.id);
    case "reset":
      return [];
  }
}

/** Parse persisted session state; returns null on anything malformed (caller shows error state). */
export function parseStored(raw: string | null): DemoRecord[] | null {
  if (raw == null) return [];
  try {
    const v: unknown = JSON.parse(raw);
    if (!Array.isArray(v)) return null;
    const ok = v.every(
      (r) => r && typeof r.id === "string" && typeof r.title === "string" && typeof r.note === "string" && typeof r.updatedAt === "string",
    );
    return ok ? (v as DemoRecord[]) : null;
  } catch {
    return null;
  }
}
