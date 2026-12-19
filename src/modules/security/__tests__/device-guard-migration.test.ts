import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("device owner heartbeat guard (lov_finding_cfed47730217c26d)", () => {
  it("defines guard_device_owner_heartbeat_update in migration 0006 blocking status and capabilities edits", () => {
    const sql = readFileSync(
      resolve(process.cwd(), "drizzle/migrations/0006_property_transfer_atomic_org_and_device_owner_guard.sql"),
      "utf8",
    );
    expect(sql).toContain("guard_device_owner_heartbeat_update");
    expect(sql).toContain("NEW.status IS DISTINCT FROM OLD.status");
    expect(sql).toContain("NEW.capabilities IS DISTINCT FROM OLD.capabilities");
    expect(sql).toContain("trg_devices_guard_owner_heartbeat");
  });

  it("ensures no Drizzle migration creates public.devices without attaching the owner guard", () => {
    const dir = resolve(process.cwd(), "drizzle/migrations");
    const files = readdirSync(dir).filter((f) => f.endsWith(".sql"));
    for (const file of files) {
      const sql = readFileSync(resolve(dir, file), "utf8");
      if (/CREATE\s+TABLE\s+(IF\s+NOT\s+EXISTS\s+)?public\.devices\b/i.test(sql)) {
        expect(sql).toContain("trg_devices_guard_owner_heartbeat");
      }
    }
  });
});