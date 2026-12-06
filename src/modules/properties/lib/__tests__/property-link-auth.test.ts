import { describe, it, expect, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { assertCanLinkCustomerToProperty } from "../property-link-auth";

function makeMockSupabase(opts: {
  isStaff: boolean;
  inActiveOrg?: boolean;
  propertyRow?: { id: string; organisation_id: string | null } | null;
  customerRow?: { id: string; organisation_id: string | null } | null;
}) {
  const rpc = vi.fn(async (fnName: string) => {
    if (fnName === "is_staff") return { data: opts.isStaff, error: null };
    if (fnName === "in_active_org") return { data: opts.inActiveOrg ?? false, error: null };
    throw new Error(`Unexpected rpc: ${fnName}`);
  });

  const from = vi.fn((table: string) => ({
    select: () => ({
      eq: () => ({
        maybeSingle: async () => {
          if (table === "properties") return { data: opts.propertyRow ?? null, error: null };
          if (table === "customers") return { data: opts.customerRow ?? null, error: null };
          throw new Error(`Unexpected table: ${table}`);
        },
      }),
    }),
  }));

  return { rpc, from } as unknown as Parameters<typeof assertCanLinkCustomerToProperty>[0]["supabase"];
}

describe("assertCanLinkCustomerToProperty permission regression", () => {
  const orgA = "11111111-1111-1111-1111-111111111111";
  const orgB = "22222222-2222-2222-2222-222222222222";

  it("rejects non-staff customer even when SELECT policies expose both property and customer", async () => {
    const supabase = makeMockSupabase({
      isStaff: false,
      inActiveOrg: true,
      propertyRow: { id: "prop-1", organisation_id: orgA },
      customerRow: { id: "cust-1", organisation_id: orgA },
    });

    await expect(
      assertCanLinkCustomerToProperty({
        supabase,
        userId: "customer-user-1",
        propertyId: "prop-1",
        customerId: "cust-1",
      }),
    ).rejects.toThrow(/staff role required/i);
  });

  it("rejects staff when property organisation_id is null", async () => {
    const supabase = makeMockSupabase({
      isStaff: true,
      inActiveOrg: true,
      propertyRow: { id: "prop-1", organisation_id: null },
      customerRow: { id: "cust-1", organisation_id: orgA },
    });

    await expect(
      assertCanLinkCustomerToProperty({
        supabase,
        userId: "staff-user-1",
        propertyId: "prop-1",
        customerId: "cust-1",
      }),
    ).rejects.toThrow(/non-null organisation_id/i);
  });

  it("rejects staff when customer organisation_id is null", async () => {
    const supabase = makeMockSupabase({
      isStaff: true,
      inActiveOrg: true,
      propertyRow: { id: "prop-1", organisation_id: orgA },
      customerRow: { id: "cust-1", organisation_id: null },
    });

    await expect(
      assertCanLinkCustomerToProperty({
        supabase,
        userId: "staff-user-1",
        propertyId: "prop-1",
        customerId: "cust-1",
      }),
    ).rejects.toThrow(/non-null organisation_id/i);
  });

  it("rejects staff when property and customer belong to different organisations", async () => {
    const supabase = makeMockSupabase({
      isStaff: true,
      inActiveOrg: true,
      propertyRow: { id: "prop-1", organisation_id: orgA },
      customerRow: { id: "cust-1", organisation_id: orgB },
    });

    await expect(
      assertCanLinkCustomerToProperty({
        supabase,
        userId: "staff-user-1",
        propertyId: "prop-1",
        customerId: "cust-1",
      }),
    ).rejects.toThrow(/non-null organisation_id/i);
  });

  it("rejects staff when caller is not in_active_org for the shared organisation", async () => {
    const supabase = makeMockSupabase({
      isStaff: true,
      inActiveOrg: false,
      propertyRow: { id: "prop-1", organisation_id: orgA },
      customerRow: { id: "cust-1", organisation_id: orgA },
    });

    await expect(
      assertCanLinkCustomerToProperty({
        supabase,
        userId: "staff-user-1",
        propertyId: "prop-1",
        customerId: "cust-1",
      }),
    ).rejects.toThrow(/active organization/i);
  });

  it("allows staff when both records share a non-null organisation_id and caller is in_active_org", async () => {
    const supabase = makeMockSupabase({
      isStaff: true,
      inActiveOrg: true,
      propertyRow: { id: "prop-1", organisation_id: orgA },
      customerRow: { id: "cust-1", organisation_id: orgA },
    });

    const res = await assertCanLinkCustomerToProperty({
      supabase,
      userId: "staff-user-1",
      propertyId: "prop-1",
      customerId: "cust-1",
    });
    expect(res).toEqual({ organisationId: orgA });
  });
});

describe("atomic property transfer and canonical device-owner guard invariants", () => {
  it("linkCustomerToProperty gates every mutation with assertCanLinkCustomerToProperty and uses transfer_property_primary_for_actor", () => {
    const src = fs.readFileSync(
      path.resolve(__dirname, "../properties.functions.ts"),
      "utf8",
    );
    const fnIdx = src.indexOf("export const linkCustomerToProperty");
    const gateIdx = src.indexOf("await assertCanLinkCustomerToProperty(", fnIdx);
    const branchIdx = src.indexOf('if (wantsPrimary && role === "owner")', fnIdx);
    const rpcIdx = src.indexOf('rpc("transfer_property_primary_for_actor"', fnIdx);

    expect(fnIdx).toBeGreaterThan(-1);
    expect(gateIdx).toBeGreaterThan(fnIdx);
    expect(gateIdx).toBeLessThan(branchIdx);
    expect(rpcIdx).toBeGreaterThan(branchIdx);
  });

  it("canonical Drizzle device-owner guard migration protects status without creating public.devices", () => {
    const sql = fs.readFileSync(
      path.resolve(process.cwd(), "drizzle/migrations/0006_property_transfer_atomic_org_and_device_owner_guard.sql"),
      "utf8",
    );
    expect(sql).toContain("guard_device_owner_heartbeat_update");
    expect(sql).toContain("NEW.status IS DISTINCT FROM OLD.status");
    expect(sql).toContain("to_regclass('public.devices') IS NOT NULL");
    expect(sql).not.toMatch(/CREATE\s+TABLE\s+(IF\s+NOT\s+EXISTS\s+)?public\.devices/i);
  });
});