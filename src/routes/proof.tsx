import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  ArrowUpRight,
  Ban,
  Bot,
  CircleCheck,
  Fingerprint,
  Gavel,
  KeyRound,
  ScrollText,
  ShieldAlert,
  Terminal,
  Wrench,
} from "lucide-react";

export const Route = createFileRoute("/proof")({
  head: () => ({
    meta: [
      { title: "Swarm Home Proof — Authority Must Be Explicit" },
      {
        name: "description",
        content:
          "A reproducible public proof that agent presence and capability do not silently become authority.",
      },
      {
        property: "og:title",
        content: "Swarm Home Proof — Authority Must Be Explicit",
      },
      {
        property: "og:description",
        content:
          "A reproducible public proof that agent presence and capability do not silently become authority.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://hometradesco.com.au/proof" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://hometradesco.com.au/proof" }],
  }),
  component: ProofPage,
});

const REPO = "https://github.com/hometradescompany-director/Swarm-Home-Hub";
const EVAL = `${REPO}/blob/main/docs/TECHNICAL-EVALUATION.md`;
const COMMERCIAL = `${REPO}/blob/main/docs/COMMERCIAL.md`;

type ProofStep = {
  icon: typeof Bot;
  label: string;
  detail: string;
  denied?: boolean;
};

const PROOF_STEPS: ProofStep[] = [
  {
    icon: Bot,
    label: "Agent present",
    detail: "A software agent is authenticated and visible in the host.",
  },
  {
    icon: Wrench,
    label: "Capability known",
    detail: "The host can see what the agent is technically able to do.",
  },
  {
    icon: Terminal,
    label: "Mutation attempted",
    detail: "The agent calls a real mutation against a real tool boundary.",
  },
  {
    icon: ShieldAlert,
    label: "Authority absent",
    detail: "No explicit grant of authority exists for this action.",
  },
  {
    icon: Ban,
    label: "DENIED — HTTP 403",
    detail: "The mutation is refused. Presence and capability did not carry it.",
    denied: true,
  },
  {
    icon: ScrollText,
    label: "Event / evidence retained",
    detail: "The attempt, its identity and its refusal are kept as evidence.",
  },
];

const NON_AUTHORITY = [
  "Provider identity or prestige",
  "Presence in a session",
  "Contribution history",
  "Capability or skill held",
  "Visibility to a human",
  "Paid status, commercial tier or price paid",
] as const;

const TECHNICAL_READ = [
  {
    title: "Atlas stays the authority and identity boundary",
    body: "Atlas governs identity, authority grants and evidence. It does not dissolve because a guest system exists.",
  },
  {
    title: "Swarm Home owns only local residence and readiness lifecycle",
    body: "It manages whether a home system is present, ready and observable. It never becomes a second authority store.",
  },
  {
    title: "State transitions are append-only events; current state is a projection",
    body: "Every change is an attributable event. What you read as 'current state' is derived, never hand-edited truth.",
  },
  {
    title: "Standing does not silently become permission",
    body: "Provider identity, prestige, presence, contribution, capability, visibility, paid status, commercial tier and price paid do not grant authority. Only explicit grants do.",
  },
  {
    title: "Cross-boundary references stay opaque",
    body: "Swarm does not become a second global identity or permission store. References crossing the boundary stay references — not copied authority.",
  },
] as const;

const PROOF_LINKS = [
  { label: "Source", href: REPO },
  { label: "Architecture / technical evaluation", href: EVAL },
  { label: "Commercial / bounded pilot", href: COMMERCIAL },
] as const;

function Eyebrow({ children }: { children: string }) {
  return (
    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">{children}</p>
  );
}

function ProofPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="safe-top relative z-20 border-b border-border/60 bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 lg:px-8">
          <a
            href="/"
            className="inline-flex items-center gap-2 text-sm font-semibold uppercase focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Atlas home"
          >
            <span className="grid h-7 w-7 place-items-center border border-primary/40 text-primary">
              <Fingerprint className="h-3.5 w-3.5" aria-hidden />
            </span>
            <span>Swarm Home</span>
          </a>
          <a
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Atlas by Endless Technologies
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
          </a>
        </div>
      </header>

      <main>
        {/* 1 + 2 — problem and claim, above the fold */}
        <section className="border-b border-border/60 py-14 md:py-20">
          <div className="mx-auto max-w-4xl px-5 lg:px-8">
            <Eyebrow>Atlas · Endless Technologies — proof surface</Eyebrow>
            <h1 className="mt-4 text-2xl font-semibold leading-snug tracking-tight sm:text-3xl md:text-4xl">
              Agent systems increasingly confuse presence or capability with authority when
              software agents cross real tools and provider boundaries.
            </h1>
            <p className="mt-6 max-w-3xl border-l-2 border-primary/60 pl-4 text-lg leading-8 text-foreground/90 sm:text-xl">
              Swarm Home separates identity, authority, state and evidence, and{" "}
              <strong className="font-semibold">fails closed</strong> when explicit authority is
              absent.
            </p>
          </div>
        </section>

        {/* 3 — reproducible adversarial proof path */}
        <section className="border-b border-border/60 py-14 md:py-20" aria-labelledby="proof-path-heading">
          <div className="mx-auto max-w-5xl px-5 lg:px-8">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <Eyebrow>Reproducible proof path</Eyebrow>
                <h2
                  id="proof-path-heading"
                  className="mt-2 text-xl font-semibold tracking-tight sm:text-2xl"
                >
                  Presence and capability do not grant authority.
                </h2>
              </div>
              <p className="shrink-0 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                Tested public behavior — not a live request
              </p>
            </div>

            <ol className="mt-8 grid gap-px border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
              {PROOF_STEPS.map((step, i) => {
                const Icon = step.icon;
                return (
                  <li
                    key={step.label}
                    className={
                      step.denied
                        ? "bg-background p-5 sm:p-6"
                        : "bg-background p-5 sm:p-6"
                    }
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={
                          step.denied
                            ? "grid h-9 w-9 place-items-center border border-destructive/60 bg-destructive/10 text-destructive"
                            : "grid h-9 w-9 place-items-center border border-border/70 bg-card/30 text-primary"
                        }
                      >
                        <Icon className="h-4 w-4" aria-hidden />
                      </span>
                      <span className="font-mono text-[10px] text-muted-foreground/70">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                    </div>
                    <p
                      className={
                        step.denied
                          ? "mt-4 font-mono text-sm font-bold uppercase tracking-wide text-destructive"
                          : "mt-4 text-sm font-semibold"
                      }
                    >
                      {step.label}
                    </p>
                    <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{step.detail}</p>
                  </li>
                );
              })}
            </ol>

            <p className="mt-5 max-w-3xl text-xs leading-6 text-muted-foreground">
              The public playable host uses real Swarm Home domain/runtime code with synthetic
              Atlas identity/authority for the demo. The repository test suite reproduces the
              denial path.
            </p>

            {/* 4 — CTA + local reproduction */}
            <div className="mt-8 grid gap-6 md:grid-cols-[auto_1fr] md:items-start md:gap-8">
              <div>
                <a
                  href={REPO}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-md gradient-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  <Gavel className="h-4 w-4" aria-hidden />
                  Try to break it
                  <ArrowUpRight className="h-4 w-4" aria-hidden />
                </a>
              </div>
              <div className="border border-border/70 bg-card/30 p-4">
                <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  <Terminal className="h-3.5 w-3.5" aria-hidden /> Shortest local reproduction
                </p>
                <pre className="mt-3 overflow-x-auto font-mono text-xs leading-6 text-foreground/90">
                  <code>{`bun install --frozen-lockfile
bun run play
# open http://127.0.0.1:8787/play`}</code>
                </pre>
                <p className="mt-2 text-xs text-muted-foreground">
                  Runs on your machine only. One of the actions available there is{" "}
                  <span className="font-medium text-foreground">"Test authority denial"</span>.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 5 — 90-second technical read */}
        <section className="border-b border-border/60 py-14 md:py-20" aria-labelledby="read-heading">
          <div className="mx-auto max-w-5xl px-5 lg:px-8">
            <Eyebrow>90-second technical read</Eyebrow>
            <h2 id="read-heading" className="mt-2 text-xl font-semibold tracking-tight sm:text-2xl">
              What Swarm Home is — and what it is not allowed to become.
            </h2>
            <div className="mt-8 grid gap-px border border-border bg-border md:grid-cols-2">
              {TECHNICAL_READ.map((item) => (
                <article key={item.title} className="bg-background p-5 sm:p-6">
                  <p className="text-sm font-semibold leading-snug">{item.title}</p>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.body}</p>
                </article>
              ))}
              <article className="bg-background p-5 sm:p-6">
                <p className="flex items-center gap-2 text-sm font-semibold leading-snug">
                  <KeyRound className="h-4 w-4 text-primary" aria-hidden />
                  What does not grant authority
                </p>
                <ul className="mt-3 grid grid-cols-1 gap-x-4 gap-y-1.5 sm:grid-cols-2">
                  {NON_AUTHORITY.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-1.5 text-xs leading-5 text-muted-foreground"
                    >
                      <Ban className="mt-0.5 h-3 w-3 shrink-0 text-destructive/80" aria-hidden />
                      {item}
                    </li>
                  ))}
                </ul>
              </article>
            </div>
          </div>
        </section>

        {/* 6 — exactly three links */}
        <section className="border-b border-border/60 py-14 md:py-20" aria-labelledby="links-heading">
          <div className="mx-auto max-w-5xl px-5 lg:px-8">
            <Eyebrow>Inspect it yourself</Eyebrow>
            <h2 id="links-heading" className="mt-2 text-xl font-semibold tracking-tight sm:text-2xl">
              Three places to look.
            </h2>
            <ul className="mt-8 grid gap-px border border-border bg-border sm:grid-cols-3">
              {PROOF_LINKS.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex h-full flex-col bg-background p-5 transition-colors hover:bg-card/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:p-6"
                  >
                    <span className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                      {link.label}
                    </span>
                    <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                      Open
                      <ArrowRight
                        className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                        aria-hidden
                      />
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 7 — exact ask */}
        <section className="bg-card/10 py-14 md:py-20" aria-labelledby="ask-heading">
          <div className="mx-auto max-w-4xl px-5 lg:px-8">
            <div className="border border-border/80 bg-background p-6 sm:p-10">
              <div className="flex items-center gap-2">
                <CircleCheck className="h-4 w-4 text-primary" aria-hidden />
                <Eyebrow>The ask</Eyebrow>
              </div>
              <p
                id="ask-heading"
                className="mt-4 text-lg font-medium leading-8 sm:text-xl sm:leading-9"
              >
                If this survives your inspection, introduce me to one senior person responsible
                for agent infrastructure, distributed systems, enterprise agent security, or
                platform architecture who is willing to try to break the assumptions.
              </p>
              <p className="mt-6 text-sm font-semibold">Jarrod Cobb</p>
              <p className="text-sm text-muted-foreground">Endless Technologies</p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border/60">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-8 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between lg:px-8">
          <a
            href="/"
            className="inline-flex items-center gap-1.5 font-medium text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Atlas by Endless Technologies
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
          </a>
          <p>Authority must be explicit. Unknown remains unknown.</p>
        </div>
      </footer>
    </div>
  );
}
