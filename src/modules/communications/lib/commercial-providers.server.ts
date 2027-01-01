// Provider I/O only. The existing Communications registry owns Atlas references.
// No provider response or credentials are persisted by these transports.
type Fetch = typeof fetch;
type ObjectValue = Record<string, unknown>;

export type ProviderBlock =
  | "not_connected"
  | "identity_unproven"
  | "payment_required"
  | "permission"
  | "rate_limited"
  | "provider_error"
  | "approval_required";

export class ProviderBlocked extends Error {
  readonly block: ProviderBlock;

  constructor(block: ProviderBlock) {
    super(block);
    this.block = block;
  }
}

function object(value: unknown): ObjectValue {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new ProviderBlocked("provider_error");
  return value as ObjectValue;
}

function id(value: unknown): string {
  const s = typeof value === "number" && Number.isSafeInteger(value) ? String(value) : value;
  if (typeof s !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(s))
    throw new ProviderBlocked("provider_error");
  return s;
}

function label(value: unknown, max = 160): string {
  if (typeof value !== "string") throw new ProviderBlocked("provider_error");
  return value.slice(0, max);
}

async function getJson(
  fetcher: Fetch,
  url: string,
  headers: Record<string, string>,
  init: RequestInit = {},
): Promise<ObjectValue> {
  let response: Response;
  try {
    response = await fetcher(url, {
      ...init,
      headers: { Accept: "application/json", ...headers },
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new ProviderBlocked("provider_error");
  }
  if (!response.ok) {
    throw new ProviderBlocked(
      response.status === 401 || response.status === 403
        ? "permission"
        : response.status === 402
          ? "payment_required"
          : response.status === 429
            ? "rate_limited"
            : "provider_error",
    );
  }
  try {
    const reader = response.body?.getReader();
    if (!reader) throw new ProviderBlocked("provider_error");
    const decoder = new TextDecoder();
    let text = "";
    let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 2_000_000) {
          await reader.cancel();
          throw new ProviderBlocked("provider_error");
        }
        text += decoder.decode(value, { stream: true });
      }
      text += decoder.decode();
    } finally {
      reader.releaseLock();
    }
    return object(JSON.parse(text));
  } catch {
    throw new ProviderBlocked("provider_error");
  }
}

export type Campaign = {
  id: string;
  name: string;
  status: string;
  dailyLimitUsd: number | null;
};

export function expleeClient(key: string, projectId: string, fetcher: Fetch = fetch) {
  if (!key || !projectId) throw new ProviderBlocked("not_connected");
  const project = id(projectId);
  const base = "https://api.explee.com/public/api/v1/autogtm/campaigns";
  const headers = { "X-API-Key": key };
  const client = {
    async list(): Promise<Campaign[]> {
      const url = new URL(base);
      url.searchParams.set("project_id", project);
      const result = await getJson(fetcher, url.href, headers);
      if (!Array.isArray(result.campaigns)) throw new ProviderBlocked("provider_error");
      return result.campaigns.slice(0, 100).map((entry: unknown) => {
        const row = object(entry);
        if (id(row.project_id) !== project) throw new ProviderBlocked("identity_unproven");
        return {
          id: id(row.id),
          name: label(row.name),
          status: label(row.status, 80),
          dailyLimitUsd:
            typeof row.daily_limit_usd === "number" &&
            Number.isFinite(row.daily_limit_usd) &&
            row.daily_limit_usd >= 0
              ? row.daily_limit_usd
              : null,
        };
      });
    },
    async start(
      approval: {
        projectId: string;
        campaignId: string;
        status: string;
        maxDailyUsd: number;
        operationId: string;
      },
      claim: (input: Readonly<typeof approval>) => Promise<boolean>,
    ): Promise<{ status: "requested" | "unknown" }> {
      const intent = Object.freeze({ ...approval });
      if (
        intent.projectId !== project ||
        !Number.isFinite(intent.maxDailyUsd) ||
        intent.maxDailyUsd <= 0 ||
        !/^[A-Za-z0-9_-]{16,128}$/.test(intent.operationId)
      )
        throw new ProviderBlocked("approval_required");
      const selected = (await client.list()).find((row) => row.id === intent.campaignId);
      if (
        !selected ||
        selected.status !== intent.status ||
        selected.dailyLimitUsd === null ||
        selected.dailyLimitUsd <= 0 ||
        selected.dailyLimitUsd > intent.maxDailyUsd ||
        !(await claim(intent))
      )
        throw new ProviderBlocked("approval_required");
      // This operation is intentionally NOT exposed by a server function yet.
      // A trusted caller must claim an exact reviewed approval, including
      // project budget, offer, audience, copy, and consent outside this transport.
      try {
        const response = await fetcher(base + "/" + id(selected.id) + "/start", {
          method: "POST",
          headers,
          redirect: "error",
          signal: AbortSignal.timeout(15_000),
        });
        return { status: response.ok ? "requested" : "unknown" };
      } catch {
        return { status: "unknown" };
      }
    },
  };
  return client;
}

/** Brevo is a separate campaign provider, not a fallback that silently sends. */
export function brevoClient(key: string, fetcher: Fetch = fetch) {
  if (!key) throw new ProviderBlocked("not_connected");
  return {
    async list(): Promise<Campaign[]> {
      const result = await getJson(
        fetcher,
        "https://api.brevo.com/v3/emailCampaigns?limit=20&offset=0",
        { "api-key": key },
      );
      if (!Array.isArray(result.campaigns)) throw new ProviderBlocked("provider_error");
      return result.campaigns.slice(0, 20).map((entry: unknown) => {
        const row = object(entry);
        return {
          id: id(row.id),
          name: label(row.name),
          status: label(row.status, 80),
          dailyLimitUsd: null,
        };
      });
    },
  };
}

export async function checkApollo(key: string, fetcher: Fetch = fetch): Promise<void> {
  if (!key) throw new ProviderBlocked("not_connected");
  const result = await getJson(fetcher, "https://api.apollo.io/api/v1/auth/health", {
    "x-api-key": key,
  });
  if (result.healthy !== true || result.is_logged_in !== true)
    throw new ProviderBlocked("identity_unproven");
}

/** Telnyx preflight is a read-only account request; balance is not delivery. */
export async function checkTelnyx(key: string, fetcher: Fetch = fetch): Promise<void> {
  if (!key) throw new ProviderBlocked("not_connected");
  await getJson(fetcher, "https://api.telnyx.com/v2/balance", {
    Authorization: "Bearer " + key,
  });
}

/** One approved SMS, no retry or provider failover. Not callable from the UI.
 * The caller MUST inject the existing durable authority/claim operation, scoped
 * to the exact recipient, text, sender and operation ID. A claim cannot be reused.
 */
export async function sendTelnyxSms(
  key: string,
  input: { from: string; to: string; text: string; operationId: string },
  claim: (intent: Readonly<typeof input>) => Promise<boolean>,
  fetcher: Fetch = fetch,
): Promise<{ status: "accepted"; providerId: string } | { status: "unknown" }> {
  if (!key) throw new ProviderBlocked("not_connected");
  const value = Object.freeze({ ...input });
  const number = /^\+[1-9]\d{6,14}$/;
  if (
    !number.test(value.from) ||
    !number.test(value.to) ||
    !value.text.trim() ||
    value.text.length > 1600 ||
    !/^[A-Za-z0-9_-]{16,128}$/.test(value.operationId)
  )
    throw new ProviderBlocked("approval_required");
  if (!(await claim(value))) throw new ProviderBlocked("approval_required");
  try {
    const result = await getJson(
      fetcher,
      "https://api.telnyx.com/v2/messages",
      { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      {
        method: "POST",
        body: JSON.stringify({ from: value.from, to: value.to, text: value.text }),
      },
    );
    return { status: "accepted", providerId: id(object(result.data).id) };
  } catch {
    // Outcome uncertain after the durable claim. Never automatically retry.
    return { status: "unknown" };
  }
}

function graphId(value: unknown): string {
  // Graph message IDs can contain base64 characters, including padding.
  if (typeof value !== "string" || !/^[A-Za-z0-9_+=/-]{1,1024}$/.test(value))
    throw new ProviderBlocked("provider_error");
  return value;
}

export type OutlookSummary = {
  id: string;
  subject: string;
  sender: string;
  receivedAt: string;
  isRead: boolean;
};

/** Shared native reader. Only server-constructed, fixed endpoints may be used. */
function createOutlookReader(
  expectedPrincipal: string,
  request: (path: string) => Promise<ObjectValue>,
) {
  if (!expectedPrincipal) throw new ProviderBlocked("not_connected");
  async function verified() {
    const profile = await request("/me?$select=id");
    if (profile.id !== expectedPrincipal) throw new ProviderBlocked("identity_unproven");
  }
  function summary(raw: unknown): OutlookSummary {
    const row = object(raw);
    const from = row.from ? object(object(row.from).emailAddress) : null;
    if (typeof row.isRead !== "boolean") throw new ProviderBlocked("provider_error");
    return {
      id: graphId(row.id),
      subject: label(row.subject, 500),
      sender: from ? label(from.address, 320) : "(sender unavailable)",
      receivedAt: label(row.receivedDateTime, 80),
      isRead: row.isRead,
    };
  }
  const folder = "/me/mailFolders/inbox/messages";
  const select = "id,subject,from,receivedDateTime,isRead";
  return {
    async list(): Promise<OutlookSummary[]> {
      await verified();
      const result = await request(
        folder + "?$top=20&$select=" + select + "&$orderby=receivedDateTime%20desc",
      );
      if (!Array.isArray(result.value)) throw new ProviderBlocked("provider_error");
      return result.value.slice(0, 20).map(summary);
    },
    async open(messageId: string): Promise<OutlookSummary & { body: string }> {
      const selected = graphId(messageId);
      await verified();
      const raw = await request(
        folder + "/" + encodeURIComponent(selected) + "?$select=" + select + ",body",
      );
      const row = summary(raw);
      const body = object(raw.body);
      if (row.id !== selected || String(body.contentType).toLowerCase() !== "text")
        throw new ProviderBlocked("provider_error");
      return { ...row, body: label(body.content, 100_000) };
    },
  };
}

/** Exact Graph endpoint behind a trusted delegated token (offline tests/canary). */
export function outlookReader(
  expectedPrincipal: string,
  getAccessToken: () => Promise<string>,
  fetcher: Fetch = fetch,
) {
  if (!expectedPrincipal) throw new ProviderBlocked("not_connected");
  const withReader = async () => {
    const token = await getAccessToken();
    if (!token) throw new ProviderBlocked("not_connected");
    return createOutlookReader(expectedPrincipal, (path) =>
      getJson(fetcher, "https://graph.microsoft.com/v1.0" + path, {
        Authorization: "Bearer " + token,
        Prefer: 'outlook.body-content-type="text"',
      }),
    );
  };
  return {
    async list() {
      return (await withReader()).list();
    },
    async open(messageId: string) {
      graphId(messageId);
      return (await withReader()).open(messageId);
    },
  };
}

/** Uses the managed project connection (Lovable refreshes Microsoft's token).
 * No raw OAuth access/refresh token is read from the caller or stored in Atlas.
 * The gateway route must be proven with a real read before commissioning.
 */
export function outlookManagedReader(
  expectedPrincipal: string,
  lovableKey: string,
  connectionKey: string,
  fetcher: Fetch = fetch,
) {
  if (!lovableKey || !connectionKey) throw new ProviderBlocked("not_connected");
  return createOutlookReader(expectedPrincipal, (path) =>
    getJson(fetcher, "https://connector-gateway.lovable.dev/microsoft_outlook/v1.0" + path, {
      Authorization: "Bearer " + lovableKey,
      "X-Connection-Api-Key": connectionKey,
      Prefer: 'outlook.body-content-type="text"',
    }),
  );
}
