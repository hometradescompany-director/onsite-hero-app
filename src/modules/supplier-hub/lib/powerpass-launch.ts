// Helpers for launching supplier portals / mobile apps with safe web
// fallback. Browsers cannot reliably detect whether a custom scheme
// resolved, so we open the scheme then fall back to the web portal after
// a short delay if the document is still visible.

export function launchSupplier(opts: {
  webUrl?: string;
  appScheme?: string;
  fallbackDelayMs?: number;
}) {
  const { webUrl, appScheme, fallbackDelayMs = 700 } = opts;
  if (typeof window === "undefined") return;

  if (appScheme) {
    // Try the deep link first. If nothing handles it, the document
    // remains visible and we fall back to the web portal.
    const start = Date.now();
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        document.removeEventListener("visibilitychange", onVisibility);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    // Attempt scheme via a hidden iframe (less disruptive than location).
    const iframe = document.createElement("iframe");
    iframe.style.display = "none";
    iframe.src = appScheme;
    document.body.appendChild(iframe);

    window.setTimeout(() => {
      document.body.removeChild(iframe);
      document.removeEventListener("visibilitychange", onVisibility);
      const elapsedHidden = document.visibilityState === "hidden";
      if (!elapsedHidden && webUrl && Date.now() - start >= fallbackDelayMs) {
        window.open(webUrl, "_blank", "noopener");
      }
    }, fallbackDelayMs);
    return;
  }

  if (webUrl) window.open(webUrl, "_blank", "noopener");
}

export const POWERPASS_URLS = {
  portal: "https://www.bunnings.com.au/powerpass",
  appScheme: "powerpass://",
  orders: "https://www.bunnings.com.au/powerpass/orders",
};
