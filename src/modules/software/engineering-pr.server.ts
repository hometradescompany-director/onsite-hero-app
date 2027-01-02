// Explicit Path B read-only projection; never reads Path A/C credentials or writes GitHub.
import {
  ENGINEERING_OWNER,
  ENGINEERING_PAGE_SIZE,
  ENGINEERING_MAX_PAGE,
  parseEngineeringSearch,
  parseEngineeringRepository,
  parseEngineeringDetail,
  readEngineeringChecks,
  recommendEngineeringWork,
} from "./engineering-pr";

export function engineeringGateway(
  connectionKey: string | undefined,
  platformKey: string | undefined,
  fetcher: typeof fetch = fetch,
) {
  return async (path: string): Promise<unknown> => {
    if (!connectionKey || !platformKey)
      throw new Error("GitHub connector is not configured; no fallback attempted.");
    const response = await fetcher("https://connector-gateway.lovable.dev/github/" + path, {
      method: "GET",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: "Bearer " + platformKey,
        "X-Connection-Api-Key": connectionKey,
      },
    });
    if (!response.ok || !response.body) {
      await response.body?.cancel();
      throw new Error("GitHub observation refused or unavailable (HTTP " + response.status + ").");
    }
    const reader = response.body.getReader(),
      decoder = new TextDecoder();
    let text = "",
      size = 0;
    try {
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        size += part.value.byteLength;
        if (size > 2_000_000) {
          await reader.cancel();
          throw new Error("GitHub response exceeded observation bound.");
        }
        text += decoder.decode(part.value, { stream: true });
      }
    } finally {
      reader.releaseLock();
    }
    return JSON.parse(text + decoder.decode());
  };
}
type Read = (path: string) => Promise<unknown>;
async function verifyViewer(read: Read) {
  const viewer = (await read("user")) as { login?: unknown; type?: unknown } | null;
  if (viewer?.login !== ENGINEERING_OWNER || viewer.type !== "User")
    throw new Error("GitHub connector identity does not match the declared owner.");
}
export async function listEngineeringPRs(page: number, read: Read) {
  if (!Number.isInteger(page) || page < 1 || page > ENGINEERING_MAX_PAGE)
    throw new Error("Invalid observation page.");
  await verifyViewer(read);
  const q = new URLSearchParams({
    q: "is:pr is:open user:" + ENGINEERING_OWNER,
    sort: "updated",
    order: "desc",
    per_page: String(ENGINEERING_PAGE_SIZE),
    page: String(page),
  });
  const result = parseEngineeringSearch(await read("search/issues?" + q.toString()));
  return {
    ...result,
    page,
    observedAt: new Date().toISOString(),
    executionEnabled: false as const,
  };
}
export async function inspectEngineeringPR(repository: string, number: number, read: Read) {
  if (!parseEngineeringRepository(repository) || !Number.isSafeInteger(number) || number < 1)
    throw new Error("PR outside declared scope.");
  await verifyViewer(read);
  const path = "repos/" + repository;
  const e = parseEngineeringDetail(await read(path + "/pulls/" + number), repository, number);
  try {
    e.checks = readEngineeringChecks(
      await read(path + "/commits/" + e.head + "/check-runs?per_page=100&filter=latest"),
    );
  } catch {
    /* Missing checks are unobserved, never passing. */
  }
  return {
    repository,
    number,
    evidence: e,
    recommendations: recommendEngineeringWork(e),
    observedAt: new Date().toISOString(),
    executionEnabled: false as const,
  };
}
