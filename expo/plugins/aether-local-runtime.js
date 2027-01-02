const { withAndroidManifest, withDangerousMod } = require("expo/config-plugins");
const fs = require("node:fs/promises");
const path = require("node:path");

// Only the fixed IPv4 loopback sidecar may use HTTP; no cleartext LAN/cloud traffic.
const RESOURCE = "@xml/aether_local_runtime_network";
const XML = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="false" />
  <domain-config cleartextTrafficPermitted="true">
    <domain includeSubdomains="false">127.0.0.1</domain>
  </domain-config>
</network-security-config>
`;

module.exports = function withAetherLocalRuntime(config) {
  config = withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults.manifest;
    const app = manifest.application?.[0];
    if (!app || !app.$) throw new Error("Aether requires a main Android application");
    const existing = app.$["android:networkSecurityConfig"];
    if (existing && existing !== RESOURCE) {
      throw new Error("Aether refuses to overwrite an existing Android network security policy");
    }
    app.$["android:networkSecurityConfig"] = RESOURCE;
    return mod;
  });
  return withDangerousMod(config, [
    "android",
    async (mod) => {
      const dir = path.join(mod.modRequest.platformProjectRoot, "app", "src", "main", "res", "xml");
      await fs.mkdir(dir, { recursive: true });
      const file = path.join(dir, "aether_local_runtime_network.xml");
      try {
        const existing = await fs.readFile(file, "utf8");
        if (existing !== XML) throw new Error("Aether network policy resource already exists");
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
        await fs.writeFile(file, XML, { flag: "wx" });
      }
      return mod;
    },
  ]);
};
