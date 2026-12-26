// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - tanstackStart, viteReact, tailwindcss, tsConfigPaths, cloudflare (build-only),
//     componentTagger (dev-only), VITE_* env injection, @ path alias, React/TanStack dedupe,
//     error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... } }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { mcpPlugin } from "@lovable.dev/mcp-js/stacks/tanstack/vite";
import path from "node:path";
import { loadEnv } from "vite";
import type { Plugin } from "vite";
import { VitePWA } from "vite-plugin-pwa";

const serverEnv = loadEnv(process.env["NODE_ENV"] ?? "development", process.cwd(), "");
Object.assign(process.env, serverEnv);

type PwaBuildEnvironment = Partial<
  Pick<NodeJS.ProcessEnv, "DEV_SERVER__PROJECT_PATH" | "LOVABLE_SANDBOX">
>;

export function resolvePwaOutputDirectory(environment: PwaBuildEnvironment = process.env): string {
  return environment.LOVABLE_SANDBOX === "1" || Boolean(environment.DEV_SERVER__PROJECT_PATH)
    ? "dist/client"
    : ".output/public";
}

export function restrictPluginsToClient(plugins: Plugin[]): Plugin[] {
  for (const plugin of plugins) {
    plugin.applyToEnvironment = ({ name }) => name === "client";
  }
  return plugins;
}

export default defineConfig({
  tanstackStart: {
    server: { entry: "server" },
  },
  vite: {
    resolve: {
      alias: [
        {
          find: "entities/lib/decode.js",
          replacement: path.resolve(process.cwd(), "node_modules/entities/lib/decode.js"),
        },
        {
          find: "entities/lib/encode.js",
          replacement: path.resolve(process.cwd(), "node_modules/entities/lib/encode.js"),
        },
        {
          find: /^entities$/,
          replacement: path.resolve(process.cwd(), "node_modules/entities"),
        },
      ],
    },
    plugins: [
      mcpPlugin(),
      // Witness is offline-first: the field device must keep recording with no
      // network. Registration itself is gated in src/lib/pwa.ts, never here.
      ...restrictPluginsToClient(
        VitePWA({
          outDir: resolvePwaOutputDirectory(),
          registerType: "autoUpdate",
          injectRegister: null,
          devOptions: { enabled: false },
          filename: "sw.js",
          manifest: {
            id: "/more/witness",
            name: "Witness — tamper-evident field observations",
            short_name: "Witness",
            description:
              "Offline-first field observation recorder. Originals stay immutable, every derivative is separately provenanced, and absence is typed.",
            start_url: "/more/witness",
            scope: "/",
            display: "standalone",
            background_color: "#0f1216",
            theme_color: "#0f1216",
            icons: [
              { src: "/witness-icon-192.png", sizes: "192x192", type: "image/png" },
              { src: "/witness-icon-512.png", sizes: "512x512", type: "image/png" },
              {
                src: "/witness-icon-512.png",
                sizes: "512x512",
                type: "image/png",
                purpose: "maskable",
              },
            ],
          },
          workbox: {
            navigateFallbackDenylist: [/^\/~oauth/, /^\/api\//, /^\/lovable\//],
            runtimeCaching: [
              {
                urlPattern: ({ request }: { request: Request }) => request.mode === "navigate",
                handler: "NetworkFirst",
                options: { cacheName: "atlas-navigations", networkTimeoutSeconds: 5 },
              },
              {
                urlPattern: ({ url, request }: { url: URL; request: Request }) =>
                  url.origin === self.location.origin &&
                  !url.pathname.startsWith("/api/") &&
                  (request.destination === "script" ||
                    request.destination === "style" ||
                    request.destination === "image"),
                handler: "CacheFirst",
                options: { cacheName: "atlas-assets", expiration: { maxEntries: 200 } },
              },
            ],
          },
        }),
      ),
    ],
  },
});
