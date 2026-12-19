import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import {
  createFeedRefreshController,
  createFeedTelemetryStore,
  reconcileFeedQuery,
  stewardFeedTopic,
} from "./feed-notifications";

describe("Steward mini-feed doorbell", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  const setup = () => {
    const refresh = vi.fn();
    let visible = true;
    const controller = createFeedRefreshController({ refresh, isVisible: () => visible });
    return { controller, refresh, hide: () => { visible = false; } };
  };

  it("coalesces a burst into one authenticated-query refresh", () => {
    const { controller, refresh } = setup();
    for (let i = 0; i < 100; i++) controller.notify();
    vi.advanceTimersByTime(249);
    expect(refresh).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  describe("feed query reconciliation", () => {
    beforeEach(() => vi.useRealTimers());
    it("replaces a read started before the subscription, even without cached data", async () => {
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      const key = ["steward.events.mini", "staff-a"];
      let finishOld!: (value: string) => void;
      const oldRead = new Promise<string>((resolve) => { finishOld = resolve; });
      const queryFn = vi.fn().mockReturnValueOnce(oldRead).mockResolvedValueOnce("after join");
      const observer = new QueryObserver(client, { queryKey: key, queryFn, staleTime: 60_000 });
      const unsubscribe = observer.subscribe(() => {});

      await reconcileFeedQuery(client, key, () => true);
      expect(queryFn).toHaveBeenCalledTimes(2);
      expect(client.getQueryData(key)).toBe("after join");
      finishOld("before join");
      await oldRead;
      expect(client.getQueryData(key)).toBe("after join");
      unsubscribe();
      client.clear();
    });

    it("does not start a replacement read if the feed leaves view during cancellation", async () => {
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      const key = ["steward.events.mini", "staff-a"];
      const queryFn = vi.fn().mockReturnValue(new Promise(() => {}));
      const observer = new QueryObserver(client, { queryKey: key, queryFn });
      const unsubscribe = observer.subscribe(() => {});
      let visible = true;
      const reconciliation = reconcileFeedQuery(client, key, () => visible);
      visible = false;
      await reconciliation;
      expect(queryFn).toHaveBeenCalledTimes(1);
      unsubscribe();
      client.clear();
    });
  });
  it("reconciles on the first subscription even with a fresh cache", () => {
    const { controller, refresh } = setup();
    controller.status("SUBSCRIBED");
    vi.runAllTimers();
    expect(refresh).toHaveBeenCalledTimes(1);
  });
  it("reconciles again after a visibility-driven new subscription", () => {
    const { controller, refresh } = setup();
    controller.status("SUBSCRIBED");
    vi.runAllTimers();
    controller.dispose();
    const next = createFeedRefreshController({ refresh, isVisible: () => true });
    next.status("SUBSCRIBED");
    vi.runAllTimers();
    expect(refresh).toHaveBeenCalledTimes(2);
  });
  it("recovers missed events after a transport disconnect", () => {
    const { controller, refresh } = setup();
    controller.status("SUBSCRIBED");
    controller.status("CHANNEL_ERROR");
    controller.status("SUBSCRIBED");
    vi.runAllTimers();
    expect(refresh).toHaveBeenCalledTimes(1);
  });
  it("does not refresh from notifications after the tab becomes hidden", () => {
    const { controller, refresh, hide } = setup();
    controller.notify();
    hide();
    vi.runAllTimers();
    controller.notify();
    vi.runAllTimers();
    expect(refresh).not.toHaveBeenCalled();
  });
  it("does not reconcile a join if the feed leaves the viewport before its timer", () => {
    const { controller, refresh, hide } = setup();
    controller.status("SUBSCRIBED");
    hide();
    vi.runAllTimers();
    expect(refresh).not.toHaveBeenCalled();
  });
  it("cancels timers and late status callbacks on unmount", () => {
    const { controller, refresh } = setup();
    controller.notify();
    controller.dispose();
    controller.status("SUBSCRIBED");
    vi.runAllTimers();
    expect(refresh).not.toHaveBeenCalled();
  });
  it("uses separate existing-user topics, not a public shared feed", () => {
    expect(stewardFeedTopic("owner-a")).toBe("steward-feed:owner-a");
    expect(stewardFeedTopic("owner-b")).toBe("steward-feed:owner-b");
  });

  it("tracks session telemetry counters for coalescing, recovery, and zero background refreshes", () => {
    const store = createFeedTelemetryStore();
    const refresh = vi.fn();
    let visible = true;
    const controller = createFeedRefreshController({
      refresh,
      isVisible: () => visible,
      onNotification: (coalesced) => store.recordNotification(coalesced, "2026-12-05T00:00:00Z"),
      onRefresh: (reason) => store.recordRefresh(reason),
      onStatusChange: (status, isRecovery) => {
        if (status === "connected") store.recordJoin(isRecovery, "2026-12-05T00:00:00Z");
        else store.setStatus(status);
      },
    });

    controller.status("SUBSCRIBED");
    expect(store.getSnapshot().status).toBe("connected");
    expect(store.getSnapshot().recoveries).toBe(0);
    vi.advanceTimersByTime(250);

    controller.notify();
    controller.notify();
    controller.notify();
    vi.advanceTimersByTime(250);
    expect(store.getSnapshot().notificationsReceived).toBe(3);
    expect(store.getSnapshot().notificationsCoalesced).toBe(2);
    expect(store.getSnapshot().refreshesFromNotification).toBe(1);

    controller.status("CHANNEL_ERROR");
    expect(store.getSnapshot().status).toBe("reconnecting");
    controller.status("SUBSCRIBED");
    vi.advanceTimersByTime(250);
    expect(store.getSnapshot().recoveries).toBe(1);
    expect(store.getSnapshot().refreshesFromReconnect).toBe(1);

    visible = false;
    controller.notify();
    vi.advanceTimersByTime(250);
    expect(store.getSnapshot().refreshesFromBackground).toBe(0);
  });

  it("records an actual hidden fetch instead of hardcoding a healthy zero", () => {
    const store = createFeedTelemetryStore();
    store.recordBackgroundRead();
    expect(store.getSnapshot().refreshesFromBackground).toBe(1);
    store.reset();
    expect(store.getSnapshot().refreshesFromBackground).toBe(0);
  });
});