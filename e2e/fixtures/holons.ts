import { Buffer } from "node:buffer";
import {
  FIRST_COMMERCIAL_COHORT_KEYS,
  HOLON_SECTORS,
  HOLON_TEMPLATES,
} from "../../src/modules/holons";
import type { HolonRegistryView } from "../../src/modules/holons/templates.functions";
import type { Page } from "../harness";
import { BASE_URL } from "../harness/page";
import { signInAs } from "./auth";

// TanStack Start's dev server encodes the module and export in the RPC path.
// Match just the registry reader, leaving all other server calls alone.
const registryId = Buffer.from(
  JSON.stringify({
    file: "/src/modules/holons/templates.functions.ts?tss-serverfn-split",
    export: "listHolonTemplates_createServerFn_handler",
  }),
).toString("base64url");
const registryUrl = new URL(`/_serverFn/${registryId}`, BASE_URL);

// The browser's synthetic admin token cannot authenticate a server-side read.
export async function signInForHolons(page: Page) {
  await signInAs(page, ["admin"]);
  await page.route(`${registryUrl.href}**`, async (route) => {
    if (route.method() !== "GET" || new URL(route.url()).pathname !== registryUrl.pathname) {
      return route.continue();
    }
    const result: HolonRegistryView = {
      templates: HOLON_TEMPLATES,
      sectors: [...HOLON_SECTORS],
      firstCohortKeys: [...FIRST_COMMERCIAL_COHORT_KEYS],
    };
    await route.fulfill({ contentType: "application/json", body: JSON.stringify({ result }) });
  });
}
