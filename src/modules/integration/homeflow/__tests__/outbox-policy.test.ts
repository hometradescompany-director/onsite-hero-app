import { describe, expect, it } from "vitest";
import {
  BASE_BACKOFF_MS,
  MAX_BACKOFF_MS,
  backoffMs,
  claimExpired,
  classifyStatusCode,
  classifyTransportError,
  isReplayable,
  nextAttemptPlan,
  parseRetryAfterMs,
} from "../outbox-policy";

const NOW = new Date("2026-08-28T12:00:00.000Z");

describe("outbox policy", () => {
  it("classifies retryable vs permanent status codes", () => {
    expect(classifyStatusCode(429)).toBe("retryable");
    expect(classifyStatusCode(503)).toBe("retryable");
    expect(classifyStatusCode(408)).toBe("retryable");
    expect(classifyStatusCode(400)).toBe("permanent");
    expect(classifyStatusCode(403)).toBe("permanent");
    expect(classifyTransportError()).toBe("retryable");
  });

  it("grows backoff exponentially and stays bounded", () => {
    const noJitter = () => 0.5;
    expect(backoffMs(1, noJitter)).toBe(BASE_BACKOFF_MS);
    expect(backoffMs(2, noJitter)).toBe(BASE_BACKOFF_MS * 2);
    expect(backoffMs(40, noJitter)).toBe(MAX_BACKOFF_MS);
    expect(backoffMs(3, () => 0)).toBeLessThan(backoffMs(3, () => 1));
  });

  it("honours Retry-After in seconds and as an HTTP date", () => {
    expect(parseRetryAfterMs("30", NOW)).toBe(30_000);
    expect(parseRetryAfterMs(new Date(NOW.getTime() + 60_000).toUTCString(), NOW)).toBeGreaterThan(0);
    expect(parseRetryAfterMs("soon", NOW)).toBeNull();
    expect(parseRetryAfterMs(null, NOW)).toBeNull();
  });

  it("schedules a retry for retryable failures under the attempt limit", () => {
    const plan = nextAttemptPlan({ failureClass: "retryable", attemptCount: 2, maxAttempts: 8, now: NOW, random: () => 0.5 });
    expect(plan.status).toBe("pending");
    expect(plan.nextAttemptAt).toBe(new Date(NOW.getTime() + BASE_BACKOFF_MS * 2).toISOString());
  });

  it("fails permanently without scheduling a retry", () => {
    expect(nextAttemptPlan({ failureClass: "permanent", attemptCount: 1, now: NOW })).toMatchObject({
      status: "failed",
      nextAttemptAt: null,
    });
  });

  it("dead-letters at the configured attempt limit", () => {
    expect(nextAttemptPlan({ failureClass: "retryable", attemptCount: 3, maxAttempts: 3, now: NOW }).status).toBe(
      "dead_letter",
    );
  });

  it("permits replay only from failed or dead-letter states", () => {
    expect(isReplayable("failed")).toBe(true);
    expect(isReplayable("dead_letter")).toBe(true);
    expect(isReplayable("delivered")).toBe(false);
    expect(isReplayable("pending")).toBe(false);
  });

  it("expires a stale worker claim but respects a live one", () => {
    expect(claimExpired(null, NOW)).toBe(true);
    expect(claimExpired(new Date(NOW.getTime() - 5_000).toISOString(), NOW)).toBe(false);
    expect(claimExpired(new Date(NOW.getTime() - 120_000).toISOString(), NOW)).toBe(true);
  });
});
