/**
 * Manifest invariants for the portal token surface. These run everywhere (no
 * network) and guard the classification itself: a function must never drift
 * between "unauthenticated portal door" and "privileged surface".
 */
import { describe, expect, it } from "vitest";
import {
  CUSTOMER_IDENTITY_KEYS,
  FOREIGN_ID,
  MALFORMED_TOKEN,
  PORTAL_BACKING_TABLES,
  PORTAL_FORBIDDEN_FUNCTIONS,
  PORTAL_READ_FUNCTIONS,
  PORTAL_WRITE_FUNCTIONS,
  UNKNOWN_TOKEN,
  collectIds,
  isPortalRefusal,
} from "../portal-token-surface";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

describe("portal token surface manifest", () => {
  it("uses syntactically valid but unowned probe uuids", () => {
    expect(UNKNOWN_TOKEN).toMatch(UUID);
    expect(FOREIGN_ID).toMatch(UUID);
    expect(UNKNOWN_TOKEN).not.toBe(FOREIGN_ID);
    expect(MALFORMED_TOKEN).not.toMatch(UUID);
  });

  it("keeps read, write and forbidden sets disjoint", () => {
    const reads = PORTAL_READ_FUNCTIONS.map((f) => f.name);
    const writes = PORTAL_WRITE_FUNCTIONS.map((f) => f.name);
    const forbidden = PORTAL_FORBIDDEN_FUNCTIONS.map((f) => f.name);
    for (const name of reads) {
      expect(writes).not.toContain(name);
      expect(forbidden).not.toContain(name);
    }
    for (const name of writes) expect(forbidden).not.toContain(name);
  });

  it("has no duplicate entries", () => {
    const all = [
      ...PORTAL_READ_FUNCTIONS,
      ...PORTAL_WRITE_FUNCTIONS,
      ...PORTAL_FORBIDDEN_FUNCTIONS,
    ].map((f) => f.name);
    expect(new Set(all).size).toBe(all.length);
  });

  it("passes the token through to every portal call", () => {
    for (const call of [...PORTAL_READ_FUNCTIONS, ...PORTAL_WRITE_FUNCTIONS]) {
      expect(call.args(UNKNOWN_TOKEN)["_token"]).toBe(UNKNOWN_TOKEN);
    }
  });

  it("never embeds a real token or customer id in the manifest", () => {
    const serialized = JSON.stringify([
      ...PORTAL_READ_FUNCTIONS,
      ...PORTAL_WRITE_FUNCTIONS,
      ...PORTAL_FORBIDDEN_FUNCTIONS,
    ].map((f) => f.args(UNKNOWN_TOKEN)));
    for (const id of collectIds(JSON.parse(serialized))) {
      expect([UNKNOWN_TOKEN, FOREIGN_ID]).toContain(id);
    }
  });

  it("covers every portal-backed table that must stay closed to anon", () => {
    for (const table of ["customers", "quotes", "invoices", "job_photos"]) {
      expect(PORTAL_BACKING_TABLES).toContain(table);
    }
    expect(new Set(PORTAL_BACKING_TABLES).size).toBe(PORTAL_BACKING_TABLES.length);
  });

  it("treats only client/permission errors as refusals", () => {
    for (const status of [400, 401, 403, 404]) expect(isPortalRefusal(status)).toBe(true);
    for (const status of [200, 204, 500]) expect(isPortalRefusal(status)).toBe(false);
  });

  it("collects uuids from nested payloads for isolation comparisons", () => {
    const found = collectIds({
      customer: { id: UNKNOWN_TOKEN, name: "Not a uuid" },
      quotes: [{ id: FOREIGN_ID, items: [{ ref: FOREIGN_ID.toUpperCase() }] }],
    });
    expect(found).toEqual(new Set([UNKNOWN_TOKEN, FOREIGN_ID.toLowerCase()]));
  });

  it("names the identity keys used to prove payload ownership", () => {
    expect(CUSTOMER_IDENTITY_KEYS).toContain("id");
    expect(CUSTOMER_IDENTITY_KEYS).toContain("email");
  });
});
