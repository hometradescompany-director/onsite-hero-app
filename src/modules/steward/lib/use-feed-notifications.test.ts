import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const cleanup: Array<() => void> = [];
  const client = {
    getQueryCache: () => ({ subscribe: () => () => {} }),
    cancelQueries: vi.fn().mockResolvedValue(undefined),
    invalidateQueries: vi.fn().mockResolvedValue(undefined),
  };
  const channel = {
    on: vi.fn().mockReturnThis(),
    subscribe: vi.fn((_callback: (status: string) => void) => undefined),
  };
  return {
    cleanup,
    client,
    channel,
    createChannel: vi.fn(() => channel),
    setAuth: vi.fn().mockResolvedValue(undefined),
  };
});

vi.mock("react", () => ({
  useRef: (value: unknown) => ({ current: value }),
  useState: () => [true, vi.fn()],
  useEffect: (effect: () => void | (() => void)) => {
    const cleanup = effect();
    if (cleanup) mocks.cleanup.push(cleanup);
  },
}));
vi.mock("@tanstack/react-query", () => ({ useQueryClient: () => mocks.client }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    realtime: { setAuth: mocks.setAuth, disconnect: vi.fn() },
    channel: mocks.createChannel,
    removeChannel: vi.fn().mockResolvedValue(undefined),
    getChannels: () => [],
  },
}));

import { useFeedNotifications } from "./use-feed-notifications";

describe("visible feed subscription", () => {
  afterEach(() => {
    for (const cleanup of mocks.cleanup.splice(0)) cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("cancels a scheduled join refresh as soon as the feed leaves the viewport", async () => {
    vi.useFakeTimers();
    let updateIntersection!: IntersectionObserverCallback;
    vi.stubGlobal("document", {
      visibilityState: "visible",
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(callback: IntersectionObserverCallback) {
          updateIntersection = callback;
        }
        observe() {
          updateIntersection(
            [{ isIntersecting: true } as IntersectionObserverEntry],
            this as unknown as IntersectionObserver,
          );
        }
        disconnect() {}
      },
    );
    useFeedNotifications({
      userId: "staff-a",
      accessToken: "access",
      enabled: true,
      queryKey: ["feed"],
      element: { current: {} as HTMLElement },
    });
    await Promise.resolve();
    expect(mocks.createChannel).toHaveBeenCalledWith("steward-feed:staff-a", {
      config: { private: true },
    });
    const status = mocks.channel.subscribe.mock.calls[0][0];
    status("SUBSCRIBED");
    updateIntersection(
      [{ isIntersecting: false } as IntersectionObserverEntry],
      {} as IntersectionObserver,
    );
    vi.advanceTimersByTime(250);
    expect(mocks.client.cancelQueries).not.toHaveBeenCalled();
    expect(mocks.client.invalidateQueries).not.toHaveBeenCalled();
  });
});
