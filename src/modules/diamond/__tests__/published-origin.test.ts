import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let validator: ((input: unknown) => unknown) | undefined;
    const chain = {
      middleware: () => chain,
      inputValidator: (fn: (input: unknown) => unknown) => {
        validator = fn;
        return chain;
      },
      handler: () => ({ validator }),
    };
    return chain;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));

import { runDiamondAssessment } from "../lib/diamond.functions";

const validate = (
  runDiamondAssessment as unknown as {
    validator: (input: unknown) => unknown;
  }
).validator;

describe("Diamond published origin validation", () => {
  it("accepts the registered Atlas published host", () => {
    expect(
      validate({
        targetId: "target",
        origin: "https://endless-technologies-tech.lovable.app",
        reason: "",
      }),
    ).toMatchObject({ origin: "https://endless-technologies-tech.lovable.app" });
  });

  it.each([
    "https://other.lovable.app",
    "https://endless-technologies-tech.lovable.app.evil.test",
    "http://endless-technologies-tech.lovable.app",
  ])("rejects unapproved origin %s", (origin) => {
    expect(() => validate({ targetId: "target", origin })).toThrow();
  });
});
