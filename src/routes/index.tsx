import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Boxes, Calculator, Compass, ExternalLink, FileText, LayoutGrid, Sparkles } from "lucide-react";
import { useAuth } from "@/features/auth/AuthProvider";
import { SpiralCore } from "@/components/atlas/SpiralCore";
import { atlasSelfBody } from "@/modules/auditability/contract";


export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Atlas — the living form of the holonarchy" },
      {
        name: "description",
        content:
          "Atlas is an event-driven operating system for continuity: a living map of wholes within wholes, holding every state, phase and transition as identity, event, relationship and evidence.",
      },
      { property: "og:title", content: "Atlas — the living form of the holonarchy" },
      {
        property: "og:description",
        content: "Wholes within wholes. Every state, phase and transition between them, held as one navigable map.",
      },
      { property: "og:url", content: "/" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "/" }],
  }),
  component: IndexPage,
});

const LENSES = [
  {
    icon: Compass,
    title: "Map",
    body: "Every domain, registry, module and relation as a real body in space. Descend through the wholes until you reach the thing itself.",
  },
  {
    icon: LayoutGrid,
    title: "Hub",
    body: "The present tense of a whole: what is live, what is changing, what needs attention and what happens next.",
  },
  {
    icon: Sparkles,
    title: "Holons",
    body: "The occupational identity layer, formerly published as Companions — how Atlas reasons, challenges and keeps knowledge from dying with the individual who earned it.",
  },
];

function IndexPage() {
  const { user, loading, isStaff, isCustomer } = useAuth();

  const primary = !user
    ? { to: "/login" as const, label: "Sign in to Atlas" }
    : isStaff
      ? { to: "/atlas" as const, label: "Enter Atlas" }
      : isCustomer
        ? { to: "/portal" as const, label: "Open your portal" }
        : { to: "/login" as const, label: "Sign in" };

  return (
    <div className="relative min-h-screen overflow-hidden bg-background text-foreground">
      {/* Ambient field — soft light, depth, no imagery dependency */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -top-40 left-1/2 h-[42rem] w-[42rem] -translate-x-1/2 rounded-full bg-primary/20 blur-[140px]" />
        <div className="absolute bottom-[-18rem] right-[-10rem] h-[34rem] w-[34rem] rounded-full bg-accent/20 blur-[130px]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,transparent_0%,hsl(var(--background)/0.85)_75%)]" />
      </div>

      <header className="relative z-10 safe-top">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5">
          <span className="text-sm font-semibold tracking-[0.28em] uppercase">Atlas</span>
          <div className="flex items-center gap-2">
            <Link
              to="/more/software"
              className="inline-flex items-center gap-1.5 rounded-xl border border-border/60 bg-card/40 px-3.5 py-2 text-[12px] font-semibold backdrop-blur-xl transition hover:bg-card/70"
            >
              <Boxes className="h-3.5 w-3.5" />
              Software Hub
            </Link>
            <Link
              to={primary.to}
              className="rounded-xl border border-border/60 bg-card/40 px-3.5 py-2 text-[12px] font-semibold backdrop-blur-xl transition hover:bg-card/70"
            >
              {loading ? "…" : primary.label}
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-5xl px-5 pb-24">
        <section className="grid items-center gap-10 pt-10 md:grid-cols-[1.15fr_0.85fr] md:pt-20">
          <div>
            <p className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
              The living form of the holonarchy
            </p>
            <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-[1.05] tracking-tight md:text-6xl">
              An atlas is a navigable collection of maps.
              <span className="block text-muted-foreground">So is every living system.</span>
            </h1>
            <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-muted-foreground">
              Wholes sit inside wholes. Atlas holds that holonarchy as it actually moves — every
              state, every phase, and every transition between them — as identity, event,
              relationship and evidence rather than rows in a form.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to={primary.to}
                className="group inline-flex items-center gap-2 rounded-xl gradient-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-glow transition active:scale-[0.98]"
              >
                {loading ? "Loading…" : primary.label}
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
              </Link>
              <Link
                to="/explore/tree"
                className="inline-flex items-center gap-2 rounded-xl border border-border/60 bg-card/40 px-5 py-3 text-sm font-semibold backdrop-blur-xl transition hover:bg-card/70"
              >
                Explore the projection tree
              </Link>
              <Link
                to="/more/software"
                className="inline-flex items-center gap-2 rounded-xl border border-border/60 bg-card/40 px-5 py-3 text-sm font-semibold backdrop-blur-xl transition hover:bg-card/70"
              >
                Open the Software Hub
              </Link>

            </div>
          </div>

          {/* Atlas auditing itself, at the universal registry level. The same
              body shape repeats at every level below: inward arms read toward
              origin, outward arms toward consequence. */}
          <div className="flex flex-col items-center gap-3">
            <SpiralCore body={atlasSelfBody()} size={300} direction="inward" />
            <p className="max-w-[18rem] text-center text-[11px] leading-relaxed text-muted-foreground">
              <span className="font-semibold text-foreground">Atlas · universal registry.</span>{" "}
              Inward arms read toward origin, outward arms toward consequence. Event and
              relationship timelines are unobserved here — the public door holds no data.
            </p>
          </div>
        </section>


        <section className="mt-16 grid gap-4 md:mt-24 md:grid-cols-3">
          {LENSES.map((l) => {
            const Icon = l.icon;
            return (
              <article
                key={l.title}
                className="glass rounded-2xl p-5 transition duration-300 hover:-translate-y-0.5 hover:shadow-glow"
              >
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" />
                </span>
                <h2 className="mt-4 text-base font-semibold">{l.title}</h2>
                <p className="mt-1.5 text-[13px] leading-snug text-muted-foreground">{l.body}</p>
              </article>
            );
          })}
        </section>

        <section className="mt-16 grid gap-4 md:grid-cols-2">
          <a
            href="https://docs.google.com/document/d/1a2blSGAEQRt52kK2mmoVkO5UpeNot1JWT_C9oi-Wx20/edit?usp=drivesdk"
            target="_blank"
            rel="noopener noreferrer"
            className="group glass rounded-2xl p-5 transition duration-300 hover:-translate-y-0.5 hover:shadow-glow"
          >
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
              <FileText className="h-5 w-5" />
            </span>
            <h2 className="mt-4 flex items-center gap-1.5 text-base font-semibold">
              Endless Technologies — Full Business Plan v2.0
              <ExternalLink className="h-3.5 w-3.5 text-muted-foreground transition group-hover:text-foreground" />
            </h2>
            <p className="mt-1.5 text-[13px] leading-snug text-muted-foreground">
              31 August 2026 · current master plan. External document — opens in a new tab.
            </p>
          </a>
          <Link
            to="/more/cloud"
            hash="token-calculator"
            className="group glass rounded-2xl p-5 transition duration-300 hover:-translate-y-0.5 hover:shadow-glow"
          >
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
              <Calculator className="h-5 w-5" />
            </span>
            <h2 className="mt-4 flex items-center gap-1.5 text-base font-semibold">
              Token Calculator
              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-foreground" />
            </h2>
            <p className="mt-1.5 text-[13px] leading-snug text-muted-foreground">
              Local token, cost and budget-verdict estimate with a deterministic input fingerprint —
              the same calculator that lives on the Cloud page.
            </p>
          </Link>
        </section>

        <section className="mt-16 rounded-2xl border border-border/60 bg-card/30 p-6 backdrop-blur-xl md:mt-24">
          <p className="text-[10px] uppercase tracking-[0.24em] text-muted-foreground">The principle</p>
          <p className="mt-3 max-w-2xl text-lg leading-snug md:text-xl">
            Relationships before objects. Events before state. Enough of the path preserved to
            explain the present. A whole is never only its latest snapshot — it is every phase it
            passed through to get here.
          </p>
        </section>
      </main>
    </div>
  );
}
