import { describe, expect, it } from "vitest";
import { customerEmailTerm, customerNamePattern, escapeLike } from "../customer-dedup";
import { CommitInputSchema } from "../payment-authority";

describe("customer lookup terms", () => {
  it("matches on the first word of the name", () => {
    expect(customerNamePattern("  Dana  Whitlock ")).toBe("%Dana%");
    expect(customerNamePattern("")).toBeNull();
    expect(customerNamePattern(null)).toBeNull();
  });

  it("keeps filter syntax and wildcards literal", () => {
    expect(customerNamePattern("a,b)or(id.not.is.null Smith")).toBe("%a,b)or(id.not.is.null%");
    expect(escapeLike("100%_x\\")).toBe("100\\%\\_x\\\\");
    expect(customerEmailTerm(" d_w%@example.com ")).toBe("d\\_w\\%@example.com");
    expect(customerEmailTerm("   ")).toBeNull();
  });
});

describe("reviewer overrides", () => {
  const documentId = "11111111-1111-4111-8111-111111111111";
  it("refuses oversized customer names and emails", () => {
    expect(() => CommitInputSchema.parse({ documentId, overrides: { customer_name: "x".repeat(201) } })).toThrow();
    expect(() => CommitInputSchema.parse({ documentId, overrides: { customer_email: "x".repeat(321) } })).toThrow();
    expect(() => CommitInputSchema.parse({ documentId, overrides: { customer_name: 42 } })).toThrow();
  });
  it("accepts ordinary values", () => {
    expect(() =>
      CommitInputSchema.parse({ documentId, overrides: { customer_name: "Dana Whitlock", customer_email: "dana@example.com" } }),
    ).not.toThrow();
  });
});
