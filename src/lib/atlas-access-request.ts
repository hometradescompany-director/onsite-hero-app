import { z } from "zod";

export const accessRequestSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(254),
  team: z.string().trim().min(1).max(160),
  message: z.string().trim().min(1).max(2000),
  trap: z.string().max(200).default(""),
  commercialHubKey: z
    .string()
    .max(96)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .optional(),
});
export type AccessRequestInput = z.infer<typeof accessRequestSchema>;
export type AccessRequestRow = Omit<AccessRequestInput, "trap" | "commercialHubKey"> & {
  id: string;
  created_at: string;
  spam_suspected: boolean;
};

export async function saveAccessRequest(
  input: AccessRequestInput,
  deps: {
    id: () => string;
    resolveCommercialHub?: (key: string) => { key: string; label: string } | undefined;
    insert: (row: Omit<AccessRequestRow, "created_at">) => Promise<boolean>;
    notify: (row: Omit<AccessRequestRow, "created_at">) => Promise<unknown>;
  },
) {
  // This pure validation is the dry-run gate before any storage or email write.
  const data = accessRequestSchema.parse(input);
  // Routing annotation only. It does not grant access or create a lead.
  let message = data.message;
  if (data.commercialHubKey !== undefined) {
    const offer = deps.resolveCommercialHub?.(data.commercialHubKey);
    if (!offer || offer.key !== data.commercialHubKey)
      throw new Error("Unknown commercial onboarding profile.");
    message = `Commercial profile: ${offer.key} (${offer.label})\n\n${message}`;
    if (message.length > 2000) throw new Error("Your request is too long.");
  }
  const row = {
    id: deps.id(),
    name: data.name,
    email: data.email,
    team: data.team,
    message,
    spam_suspected: data.trap.length > 0,
  };
  if (!(await deps.insert(row)))
    throw new Error("Your request could not be saved. Please try again.");
  if (!row.spam_suspected) {
    try {
      await deps.notify(row);
    } catch {
      /* Saved requests survive notification failures. */
    }
  }
  return { ok: true as const };
}

export function assertAccessRequestOperator(results: { data: unknown; error: unknown }[]) {
  if (results.some((r) => r.error) || !results.some((r) => r.data === true)) {
    throw new Error("Only Atlas owners and admins can read access requests.");
  }
}
