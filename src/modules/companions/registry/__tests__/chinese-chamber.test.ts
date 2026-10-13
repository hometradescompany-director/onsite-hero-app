import { describe, expect, it } from "vitest";
import { CHINESE_CHAMBER, auditChineseChamber, type ChamberRecord } from "../chinese-chamber";
import { SCHEDULED_WAVES, FIRST_WAVE_SEEDS } from "../seeds";

describe("Chinese Chamber (inactive staging)", () => {
  it("stages Laozi and the standard Eight Immortals", () => {
    expect(CHINESE_CHAMBER.map((r) => r.row.slug).sort()).toEqual(
      ["cao-guojiu", "han-xiangzi", "han-zhongli", "he-xiangu", "lan-caihe", "laozi", "li-tieguai", "lu-dongbin", "zhang-guolao"],
    );
  });

  it("passes the Codex provenance audit", () => {
    expect(auditChineseChamber()).toEqual([]);
  });

  it("keeps every record held, voiceless and at declared intent", () => {
    for (const r of CHINESE_CHAMBER) {
      expect(r.row.status).toBe("held");
      expect(r.row.systemPrompt).toBeUndefined();
      expect(r.standing).toBe("declared_intent");
    }
  });

  it("fails closed on active status, staged voice, living person, or missing provenance", () => {
    const bad = {
      ...CHINESE_CHAMBER[0],
      row: { ...CHINESE_CHAMBER[0].row, status: "active", systemPrompt: "x" },
      recordClass: "living_person",
      contested: [],
      provenance: { origin_system: "x" },
    } as unknown as ChamberRecord;
    const problems = auditChineseChamber([bad]);
    expect(problems.join(" ")).toMatch(/held/);
    expect(problems.join(" ")).toMatch(/voice/);
    expect(problems.join(" ")).toMatch(/living/);
    expect(problems.join(" ")).toMatch(/provenance/);
    expect(problems.join(" ")).toMatch(/contested/);
  });

  it("is not wired into the live seed waves", () => {
    expect(FIRST_WAVE_SEEDS.some((s) => s.culture === "sinitic")).toBe(false);
    expect(SCHEDULED_WAVES.some((w) => w.culture === "sinitic")).toBe(false);
  });
});
