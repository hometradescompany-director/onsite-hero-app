import { describe, expect, it } from "vitest";
import { classifyRow, projectDeadLetter, redactResponseHeaders } from "../dead-letter";

const NOW = new Date("2026-08-28T12:00:00.000Z");

function row(overrides: Record<string, unknown> = {}) {
  return {
    id: "row-1",
    event_type: "atlas.event.accepted",
    status: "dead_letter",
    attempt_count: 8,
    max_attempts: 8,
    next_attempt_at: null,
    correlation_id: "33333333-3333-4333-8333-333333333333",
    causation_id: null,
    last_status_code: 503,
    last_error_category: "receiver_error",
    last_error_detail: "receiver responded 503",
    updated_at: NOW.toISOString(),
    response_headers: { "retry-after": "120", authorization: "Bearer super-secret" },
    ...overrides,
  } as any;
}

describe("dead-letter projection", () => {
  it("exposes next attempt, classification and retry-after", () => {
    const view = projectDeadLetter(row(), NOW);
    expect(view.status).toBe("dead_letter");
    expect(view.retryClassification).toBe("exhausted");
    expect(view.retryAfterSeconds).toBe(120);
    expect(view.attemptsRemaining).toBe(0);
    expect(view.nextAttemptAt).toBeNull();
    expect(view.replayable).toBe(true);
  });

  it("classifies a retryable failure still holding attempts", () => {
    const view = projectDeadLetter(
      row({ status: "pending", attempt_count: 2, next_attempt_at: "2026-08-28T12:05:00.000Z", last_status_code: 429 }),
      NOW,
    );
    expect(view.retryClassification).toBe("retryable");
    expect(view.attemptsRemaining).toBe(6);
    expect(view.nextAttemptAt).toBe("2026-08-28T12:05:00.000Z");
    expect(view.replayable).toBe(false);
  });

  it("classifies a permanent rejection", () => {
    expect(classifyRow(row({ status: "failed", last_status_code: 400 }))).toBe("permanent");
  });

  it("honours an HTTP-date retry-after", () => {
    const view = projectDeadLetter(
      row({ response_headers: { "Retry-After": "Fri, 28 Aug 2026 12:02:00 GMT" } }),
      NOW,
    );
    expect(view.retryAfterSeconds).toBe(120);
  });

  it("redacts credential-bearing response headers", () => {
    const headers = redactResponseHeaders({ Authorization: "Bearer x", "X-Signature": "abc", "content-type": "application/json" });
    expect(headers["authorization"]).toBe("[redacted]");
    expect(headers["x-signature"]).toBe("[redacted]");
    expect(headers["content-type"]).toBe("application/json");
    expect(JSON.stringify(projectDeadLetter(row(), NOW))).not.toContain("super-secret");
  });

  it("truncates the diagnostic and never carries an envelope body", () => {
    const view = projectDeadLetter(row({ last_error_detail: "x".repeat(500) }), NOW);
    expect(view.diagnostic).toHaveLength(200);
    expect(Object.keys(view)).not.toContain("envelope");
  });
});
