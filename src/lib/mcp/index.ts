import { auth, defineMcp } from "@lovable.dev/mcp-js";
import createLeadTool from "./tools/create-lead";
import getPropertyTimelineTool from "./tools/get-property-timeline";
import listCustomersTool from "./tools/list-customers";
import listJobsTool from "./tools/list-jobs";
import listPropertiesTool from "./tools/list-properties";
import listQuotesTool from "./tools/list-quotes";
import listSystemEventsTool from "./tools/list-system-events";

// The OAuth issuer must be the direct Supabase host; the project ref is the only
// value that survives publish unchanged and is inlined by Vite at build time.
const projectRef = import.meta.env.VITE_SUPABASE_PROJECT_ID ?? "project-ref-unset";

export default defineMcp({
  name: "atlas-project",
  title: "Atlas Project",
  version: "0.1.0",
  instructions:
    "Tools for HTC Hub / Atlas — a procedural operating system for residential construction. " +
    "Read customers, properties, jobs, quotes and the Steward event spine, and create leads. " +
    "All calls act as the signed-in user, so results respect that user's access.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [
    listCustomersTool,
    listPropertiesTool,
    getPropertyTimelineTool,
    listJobsTool,
    listQuotesTool,
    listSystemEventsTool,
    createLeadTool,
  ],
});
