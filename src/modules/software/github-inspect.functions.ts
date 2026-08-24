// Thin server-function wrapper for the read-only GitHub installation inspector.
import { createServerFn } from "@tanstack/react-start";
import { inspectGithubInstallations } from "./github-inspect.server";

export type {
  GithubInstallationReport,
  InstallationSummary,
  OrganisationSummary,
  ProbeResult,
  ViewerIdentity,
  InspectorStatus,
} from "./github-inspect.server";

export const inspectGithubInstallation = createServerFn({ method: "GET" })
  .inputValidator((data: unknown) => {
    const focus = (data as { focusAccount?: unknown } | undefined)?.focusAccount;
    return { focusAccount: typeof focus === "string" && focus.trim() ? focus.trim() : "hometradescompany-director" };
  })
  .handler(async ({ data }) => inspectGithubInstallations(data.focusAccount));
