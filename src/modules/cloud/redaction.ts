// Atlas Cloud — secret leakage prevention.
//
// Doctrine: no secret reaches the browser, a log line, an event payload or a
// test snapshot. Everything crossing an Atlas boundary passes through here.

const SECRET_PATTERNS: RegExp[] = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
  /ya29\.[A-Za-z0-9_\-.]{10,}/g,             // Google OAuth access tokens
  /AIza[0-9A-Za-z_\-]{20,}/g,                // Google API keys
  /sb_(secret|publishable)_[A-Za-z0-9_\-]{10,}/g,
  /eyJ[A-Za-z0-9_\-]{8,}\.[A-Za-z0-9_\-]{8,}\.[A-Za-z0-9_\-]{8,}/g, // JWTs
  /"private_key"\s*:\s*"(?:[^"\\]|\\.)*"/g,
  /\b[A-Za-z0-9._%+-]+@[a-z0-9-]+\.iam\.gserviceaccount\.com\b/g,
];

export const REDACTED = "[redacted]";

/** Replace anything that looks like a credential with a fixed marker. */
export function redact(input: unknown): string {
  let text = typeof input === "string" ? input : safeStringify(input);
  for (const p of SECRET_PATTERNS) text = text.replace(p, REDACTED);
  return text;
}

/** Trim provider error text to a bounded, redacted excerpt safe for events. */
export function redactedExcerpt(body: string, max = 300): string {
  return redact(body).slice(0, max);
}

function safeStringify(v: unknown): string {
  try {
    return JSON.stringify(v) ?? String(v);
  } catch {
    return String(v);
  }
}

/** Env presence report. Values never leave the server. */
export function envPresence(
  names: readonly string[],
  env: Record<string, string | undefined> = readEnv(),
): { name: string; present: boolean }[] {
  return names.map((name) => ({ name, present: Boolean(env[name] && env[name] !== "") }));
}

function readEnv(): Record<string, string | undefined> {
  try {
    return (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
  } catch {
    return {};
  }
}

/** Guard used by tests and by the console serializer. */
export function containsSecret(text: string): boolean {
  return SECRET_PATTERNS.some((p) => {
    p.lastIndex = 0;
    return p.test(text);
  });
}
