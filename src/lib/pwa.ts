/**
 * Single registrar for the offline app shell.
 *
 * A service worker is browser-held state: registered in a preview or a dev
 * session it will keep serving deleted chunks long after the code moved on.
 * So registration is refused everywhere except a real published origin, and in
 * every refused context any stale registration is actively removed.
 */

const SW_URL = "/sw.js";

function refusalReason(): string | null {
  if (typeof window === "undefined") return "no-window";
  if (!import.meta.env.PROD) return "development";
  if (window.top !== window.self) return "iframe";
  if (new URL(window.location.href).searchParams.get("sw") === "off") return "kill-switch";
  const host = window.location.hostname;
  if (host.startsWith("id-preview--") || host.startsWith("preview--")) return "lovable-preview";
  for (const domain of ["lovableproject.com", "lovableproject-dev.com", "beta.lovable.dev"]) {
    if (host === domain || host.endsWith(`.${domain}`)) return "lovable-host";
  }
  return null;
}

async function unregisterAppWorker(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  const registrations = await navigator.serviceWorker.getRegistrations();
  await Promise.allSettled(
    registrations
      .filter((r) => (r.active ?? r.waiting ?? r.installing)?.scriptURL.endsWith(SW_URL))
      .map((r) => r.unregister()),
  );
}

export type ServiceWorkerOutcome =
  | { readonly registered: true }
  | { readonly registered: false; readonly reason: string };

export async function registerAppServiceWorker(): Promise<ServiceWorkerOutcome> {
  const reason = refusalReason();
  if (reason) {
    if (typeof navigator !== "undefined") await unregisterAppWorker();
    return { registered: false, reason };
  }
  if (!("serviceWorker" in navigator)) return { registered: false, reason: "unsupported" };
  try {
    await navigator.serviceWorker.register(SW_URL, { scope: "/" });
    return { registered: true };
  } catch (error) {
    return { registered: false, reason: error instanceof Error ? error.message : "registration-failed" };
  }
}
