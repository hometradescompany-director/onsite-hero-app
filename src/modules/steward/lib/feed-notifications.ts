export const STEWARD_REFRESH_EVENT = "refresh";
export const STEWARD_BURST_MS = 250;

export function stewardFeedTopic(userId: string) {
  return `steward-feed:${userId}`;
}

export interface FeedRefreshDependencies {
  refresh: () => void;
  isStale: () => boolean;
  isVisible: () => boolean;
}

/** A data-free doorbell only invalidates the existing authenticated query. */
export function createFeedRefreshController(deps: FeedRefreshDependencies) {
  let subscribed = false;
  let disposed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const notify = () => {
    if (disposed || timer !== undefined || !deps.isVisible()) return;
    timer = setTimeout(() => {
      timer = undefined;
      if (!disposed && deps.isVisible()) deps.refresh();
    }, STEWARD_BURST_MS);
  };
  return {
    notify,
    status(status: string) {
      if (disposed || status !== "SUBSCRIBED") return;
      // Missed notifications are not replayed: always refresh on reconnect.
      if (subscribed || deps.isStale()) notify();
      subscribed = true;
    },
    dispose() {
      disposed = true;
      if (timer !== undefined) clearTimeout(timer);
    },
  };
}