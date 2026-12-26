import type { QueryClient, QueryKey } from "@tanstack/react-query";

export const STEWARD_REFRESH_EVENT = "refresh";
export const STEWARD_BURST_MS = 250;

export function stewardFeedTopic(userId: string) {
  return `steward-feed:${userId}`;
}

export type FeedConnectionState =
  | "idle"
  | "paused"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "error";

export type FeedRefreshReason = "notification" | "reconnect" | "join" | "focus";

export interface FeedSessionTelemetry {
  status: FeedConnectionState;
  lastJoinedAt: string | null;
  lastEventAt: string | null;
  recoveries: number;
  notificationsReceived: number;
  notificationsCoalesced: number;
  refreshesFromNotification: number;
  refreshesFromReconnect: number;
  refreshesFromFocus: number;
  refreshesFromBackground: number;
}

const initialTelemetry = (): FeedSessionTelemetry => ({
  status: "idle",
  lastJoinedAt: null,
  lastEventAt: null,
  recoveries: 0,
  notificationsReceived: 0,
  notificationsCoalesced: 0,
  refreshesFromNotification: 0,
  refreshesFromReconnect: 0,
  refreshesFromFocus: 0,
  refreshesFromBackground: 0,
});

export function createFeedTelemetryStore() {
  let snapshot: FeedSessionTelemetry = initialTelemetry();
  const listeners = new Set<() => void>();
  const emit = () => {
    for (const l of listeners) l();
  };
  const update = (patch: Partial<FeedSessionTelemetry>) => {
    snapshot = { ...snapshot, ...patch };
    emit();
  };
  return {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    setStatus(status: FeedConnectionState) {
      if (snapshot.status === status) return;
      update({ status });
    },
    recordJoin(isRecovery: boolean, now = new Date().toISOString()) {
      update({
        status: "connected",
        lastJoinedAt: now,
        recoveries: snapshot.recoveries + (isRecovery ? 1 : 0),
      });
    },
    recordNotification(coalesced: boolean, now = new Date().toISOString()) {
      update({
        lastEventAt: now,
        notificationsReceived: snapshot.notificationsReceived + 1,
        notificationsCoalesced: snapshot.notificationsCoalesced + (coalesced ? 1 : 0),
      });
    },
    recordRefresh(reason: FeedRefreshReason) {
      if (reason === "notification") {
        update({ refreshesFromNotification: snapshot.refreshesFromNotification + 1 });
      } else if (reason === "reconnect") {
        update({ refreshesFromReconnect: snapshot.refreshesFromReconnect + 1 });
      } else if (reason === "focus") {
        update({ refreshesFromFocus: snapshot.refreshesFromFocus + 1 });
      }
    },
    recordBackgroundRead() {
      update({ refreshesFromBackground: snapshot.refreshesFromBackground + 1 });
    },
    reset() {
      snapshot = initialTelemetry();
      emit();
    },
  };
}

export const stewardFeedTelemetry = createFeedTelemetryStore();

export async function reconcileFeedQuery(
  client: QueryClient,
  queryKey: QueryKey,
  isVisible: () => boolean,
) {
  // A read already in flight may have started before the subscription joined.
  await client.cancelQueries({ queryKey, exact: true });
  if (isVisible()) await client.invalidateQueries({ queryKey, exact: true });
}

export interface FeedRefreshDependencies {
  refresh: () => void;
  isVisible: () => boolean;
  onNotification?: (coalesced: boolean) => void;
  onRefresh?: (reason: FeedRefreshReason) => void;
  onStatusChange?: (status: FeedConnectionState, isRecovery: boolean) => void;
}

/** A data-free doorbell only invalidates the existing authenticated query. */
export function createFeedRefreshController(deps: FeedRefreshDependencies) {
  let subscribed = false;
  let disconnectedAfterJoin = false;
  let disposed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pendingReason: FeedRefreshReason = "notification";

  const schedule = (reason: FeedRefreshReason) => {
    if (disposed || !deps.isVisible()) return;
    if (timer !== undefined) {
      if (reason === "reconnect") pendingReason = "reconnect";
      return;
    }
    pendingReason = reason;
    timer = setTimeout(() => {
      timer = undefined;
      if (!disposed && deps.isVisible()) {
        deps.onRefresh?.(pendingReason);
        deps.refresh();
      }
    }, STEWARD_BURST_MS);
  };

  const notify = () => {
    if (disposed || !deps.isVisible()) return;
    const coalesced = timer !== undefined;
    deps.onNotification?.(coalesced);
    schedule("notification");
  };

  return {
    notify,
    status(status: string) {
      if (disposed) return;
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        if (subscribed) disconnectedAfterJoin = true;
        deps.onStatusChange?.(subscribed ? "reconnecting" : "error", false);
        return;
      }
      if (status === "CLOSED") {
        if (subscribed) disconnectedAfterJoin = true;
        deps.onStatusChange?.("reconnecting", false);
        return;
      }
      if (status !== "SUBSCRIBED") return;
      const isRecovery = subscribed || disconnectedAfterJoin;
      disconnectedAfterJoin = false;
      deps.onStatusChange?.("connected", isRecovery);
      // Events before this join (or during a disconnect) are not replayed.
      schedule(isRecovery ? "reconnect" : "join");
      subscribed = true;
    },
    dispose() {
      disposed = true;
      if (timer !== undefined) clearTimeout(timer);
    },
  };
}
