import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  Braces,
  Building2,
  Fingerprint,
  Globe,
  GitBranch,
  Hammer,
  Home,
  Landmark,
  Network,
  ScanSearch,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/AuthProvider";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Atlas — Continuity Infrastructure" },
      {
        name: "description",
        content:
          "Atlas governs identity, events, relationships and evidence across changing systems while keeping authority, provenance and product truth explicit.",
      },
      { property: "og:title", content: "Atlas — Continuity Infrastructure" },
      {
        property: "og:description",
        content:
          "A constitutional orchestration layer for continuity across changing systems, with explicit authority and truth boundaries.",
      },
      { property: "og:url", content: "/" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "/" }],
  }),
  component: IndexPage,
});

const CAPABILITIES = [
  {
    icon: GitBranch,
    title: "Continuity",
    body: "Carry identity and consequence through change without reducing a system to its latest snapshot.",
  },
  {
    icon: Network,
    title: "Federation",
    body: "Connect independent products through versioned contracts while their canonical truth remains where it belongs.",
  },
  {
    icon: ShieldCheck,
    title: "Governance",
    body: "Make permissions, boundaries and reconciliation explicit. A connection never grants authority by itself.",
  },
  {
    icon: ScanSearch,
    title: "Provenance & evidence",
    body: "Keep claims attributable, preserve prior states and leave unknowns typed instead of filling gaps with certainty.",
  },
] as const;

const FEDERATED_SYSTEMS = [
  { label: "Independent products", detail: "Product truth stays bounded" },
  { label: "Guest systems", detail: "Narrow capabilities only" },
  { label: "HomeFlow", detail: "Independent product truth" },
  { label: "Hubs", detail: "Operational domains" },
] as const;

const ARCHITECTURE = [
  ["Identity", "Stable identity survives renames, moves and changing implementations."],
  ["Event spine", "Meaningful transitions remain attributable and replayable."],
  ["Governed contracts", "Versioned interfaces declare capabilities, compatibility and limits."],
  ["Gateway boundaries", "Every crossing keeps source, permission and consequence visible."],
] as const;

const PRODUCT_LIVE_BADGE =
  "rounded-full border border-primary/40 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-primary";
const PRODUCT_SOON_BADGE =
  "rounded-full border border-border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground";

const PRODUCTS = [
  {
    campaign: "Campaign I",
    icon: Home,
    name: "HomeFlow",
    status: "Live",
    body: "Independent spatial design and renovation product, federated into Atlas with its own truth.",
    href: "https://habitat-hacks.lovable.app",
  },
  {
    campaign: "Campaign I",
    icon: Hammer,
    name: "Trades Hub",
    status: "Live",
    body: "The operational spine for trade businesses — jobs, quotes, invoices and properties. Sign in to enter.",
    href: "/login",
  },
  {
    campaign: "Campaign I",
    icon: Building2,
    name: "Property Hub",
    status: "Coming soon",
    body: "A property-centric operations surface. Not open for access yet.",
  },
  {
    campaign: "Campaign II",
    icon: Globe,
    name: "Forge Media / World Weaver",
    status: "Live",
    body: "Standalone narrative and worldbuilding studio, federated through a declared handoff contract.",
    href: "https://neural-forge-scape.lovable.app",
  },
  {
    campaign: "Campaign II",
    icon: Sparkles,
    name: "Reality Generator",
    status: "Coming soon",
    body: "A universal interactive storyline and imagination generator, now in corpus development.",
  },
] as const;

type Product = (typeof PRODUCTS)[number];

function ProductCard({ product }: { product: Product }) {
  const Icon = product.icon;
  const isLive = "href" in product;
  const badgeClass = isLive ? PRODUCT_LIVE_BADGE : PRODUCT_SOON_BADGE;

  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center border border-border text-primary">
          <Icon className="h-4 w-4" aria-hidden />
        </span>
        <span className={badgeClass}>{product.status}</span>
      </div>
      <p className="mt-6 text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
        {product.campaign}
      </p>
      <h3 className="mt-1 text-lg font-semibold leading-snug">{product.name}</h3>
      <p className="mt-2 flex-1 text-sm leading-6 text-muted-foreground">{product.body}</p>
      {isLive && (
        <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
          Open
          <ArrowRight
            className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
            aria-hidden
          />
        </span>
      )}
    </>
  );

  const cardClass =
    "group flex min-h-56 flex-col bg-background p-6 text-left transition-colors duration-200 hover:bg-card/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset";

  if (!isLive) {
    return (
      <article key={product.name} className={cardClass} aria-label={`${product.name} — coming soon`}>
        {body}
      </article>
    );
  }

  return product.href.startsWith("https://") ? (
    <a
      key={product.name}
      href={product.href}
      target="_blank"
      rel="noopener noreferrer"
      className={cardClass}
      aria-label={`${product.name} — opens in a new tab`}
    >
      {body}
    </a>
  ) : (
    <Link key={product.name} to={product.href as "/login"} className={cardClass}>
      {body}
    </Link>
  );
}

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
    <div className="min-h-screen overflow-hidden bg-background text-foreground">
      <header className="safe-top relative z-20 border-b border-border/60 bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 lg:px-8">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-semibold uppercase focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Atlas home"
          >
            <span className="grid h-7 w-7 place-items-center border border-primary/40 text-primary">
              <Braces className="h-3.5 w-3.5" aria-hidden />
            </span>
            <span>Atlas</span>
          </Link>

          <nav className="hidden items-center gap-6 md:flex" aria-label="Page sections">
            <a
              className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              href="#architecture"
            >
              Architecture
            </a>
            <a
              className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              href="#products"
            >
              Products
            </a>
            <a
              className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              href="#principles"
            >
              Principles
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              to="/more/software"
              className="hidden items-center gap-1.5 px-2 py-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:inline-flex"
            >
              <Boxes className="h-3.5 w-3.5" aria-hidden />
              Software Hub
            </Link>
            <Button asChild size="sm">
              <Link to={primary.to}>{loading ? "Loading…" : primary.label}</Link>
            </Button>
          </div>
        </div>
      </header>

      <main>
        <section className="relative isolate border-b border-border/60">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 -z-10 opacity-50 [background-image:linear-gradient(to_right,hsl(var(--border)/0.35)_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border)/0.25)_1px,transparent_1px)] [background-size:48px_48px] [mask-image:linear-gradient(to_bottom,black,transparent_88%)]"
          />
          <div className="mx-auto grid min-h-[42rem] max-w-6xl items-center gap-12 px-5 py-20 md:min-h-[46rem] md:grid-cols-[1.15fr_0.85fr] lg:px-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
                Atlas infrastructure
              </p>
              <h1 className="mt-5 max-w-3xl text-5xl font-semibold leading-[1.05] tracking-tight sm:text-6xl lg:text-7xl">
                Continuity infrastructure for the web.
              </h1>
              <p className="mt-6 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
                Atlas governs identity, events, relationships and evidence across changing systems,
                while keeping authority, provenance and product truth boundaries explicit.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-3">
                <Button asChild size="lg" className="group">
                  <Link to={primary.to}>
                    {loading ? "Loading…" : primary.label}
                    <ArrowRight className="transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <a href="#architecture">
                    View architecture
                    <ArrowDown aria-hidden />
                  </a>
                </Button>
                <Button asChild size="lg" variant="ghost" className="text-primary">
                  <a
                    href="https://endless-vision-guide.lovable.app"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Explore Alice Compass
                    <ArrowUpRight aria-hidden />
                  </a>
                </Button>
              </div>
              <p className="mt-4 text-sm leading-6 text-muted-foreground">
                <a
                  href="https://endless-vision-guide.lovable.app"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-border underline-offset-4 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Alice Compass
                </a>{" "}
                is an independent presentation surface — an interactive walkthrough of Atlas,
                Campaign One and the wider Endless Technologies system.
              </p>
            </div>

            <div className="relative mx-auto w-full max-w-md" aria-label="Atlas boundary model">
              <div className="absolute left-1/2 top-1/2 h-px w-[72%] -translate-x-1/2 bg-border" aria-hidden />
              <div className="absolute left-1/2 top-1/2 h-[72%] w-px -translate-y-1/2 bg-border" aria-hidden />
              <div className="relative grid aspect-square grid-cols-2 gap-5 p-2 sm:gap-8 sm:p-5">
                {FEDERATED_SYSTEMS.map((system) => (
                  <div
                    key={system.label}
                    className="flex min-w-0 flex-col justify-between border border-border bg-background/95 p-4 shadow-sm"
                  >
                    <Network className="h-4 w-4 text-muted-foreground" aria-hidden />
                    <div className="mt-8">
                      <p className="text-sm font-semibold">{system.label}</p>
                      <p className="mt-1 text-xs leading-5 text-muted-foreground">{system.detail}</p>
                    </div>
                  </div>
                ))}
                <div className="absolute left-1/2 top-1/2 flex h-32 w-32 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center border border-primary/60 bg-background text-center shadow-glow sm:h-36 sm:w-36">
                  <Fingerprint className="h-5 w-5 text-primary" aria-hidden />
                  <p className="mt-2 text-sm font-semibold">Atlas</p>
                  <p className="mt-1 max-w-24 text-[10px] leading-4 text-muted-foreground">
                    Constitutional layer
                  </p>
                </div>
              </div>
              <p className="mt-4 text-center text-xs leading-5 text-muted-foreground">
                Versioned contracts cross boundaries. Authority does not.
              </p>
            </div>
          </div>
        </section>

        <section id="architecture" className="scroll-mt-20 border-b border-border/60 py-20 md:py-28">
          <div className="mx-auto max-w-6xl px-5 lg:px-8">
            <div className="grid gap-8 md:grid-cols-[0.75fr_1.25fr] md:gap-16">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Architecture</p>
                <h2 className="mt-4 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
                  A host for boundaries, not a container for every truth.
                </h2>
              </div>
              <div className="grid gap-px border border-border bg-border sm:grid-cols-2">
                {ARCHITECTURE.map(([title, body]) => (
                  <article key={title} className="bg-background p-6">
                    <p className="text-sm font-semibold">{title}</p>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">{body}</p>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="py-20 md:py-28" aria-labelledby="capabilities-heading">
          <div className="mx-auto max-w-6xl px-5 lg:px-8">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Capabilities</p>
            <h2
              id="capabilities-heading"
              className="mt-4 max-w-xl text-3xl font-semibold leading-tight tracking-tight sm:text-4xl"
            >
              Preserve continuity without collapsing independence.
            </h2>
            <div className="mt-12 grid gap-px border border-border bg-border md:grid-cols-2 lg:grid-cols-4">
              {CAPABILITIES.map((capability) => {
                const Icon = capability.icon;
                return (
                  <article key={capability.title} className="min-h-64 bg-background p-6">
                    <span className="grid h-9 w-9 place-items-center border border-border text-primary">
                      <Icon className="h-4 w-4" aria-hidden />
                    </span>
                    <h3 className="mt-12 text-lg font-semibold">{capability.title}</h3>
                    <p className="mt-3 text-sm leading-6 text-muted-foreground">{capability.body}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section
          id="products"
          className="scroll-mt-20 border-b border-border/60 py-20 md:py-28"
          aria-labelledby="products-heading"
        >
          <div className="mx-auto max-w-6xl px-5 lg:px-8">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              Products &amp; launch surfaces
            </p>
            <h2
              id="products-heading"
              className="mt-4 max-w-xl text-3xl font-semibold leading-tight tracking-tight sm:text-4xl"
            >
              Bounded products, federated through Atlas.
            </h2>
            <p className="mt-4 max-w-2xl text-sm leading-6 text-muted-foreground">
              Each surface keeps its own product truth. Atlas federates them through versioned
              contracts — access follows each product's own boundaries.
            </p>
            <div className="mt-12 grid gap-px border border-border bg-border md:grid-cols-2 lg:grid-cols-3">
              {PRODUCTS.map((product) => (
                <ProductCard key={product.name} product={product} />
              ))}
            </div>
          </div>
        </section>

        <section
          id="principles"
          className="scroll-mt-20 border-y border-border/60 bg-card/20 py-20 md:py-28"
        >
          <div className="mx-auto grid max-w-6xl gap-8 px-5 md:grid-cols-[0.6fr_1.4fr] lg:px-8">
            <div className="flex items-start gap-3 text-primary">
              <Landmark className="mt-0.5 h-5 w-5" aria-hidden />
              <p className="text-xs font-semibold uppercase tracking-[0.2em]">Principles</p>
            </div>
            <div>
              <p className="max-w-3xl text-2xl font-medium leading-snug sm:text-3xl">
                Relationships before objects. Events before state. Preserve enough of the path to
                explain the present.
              </p>
              <p className="mt-6 max-w-2xl text-base leading-7 text-muted-foreground">
                Evidence keeps its source. Products keep their authority. Unknown remains unknown
                until observation supports a stronger claim.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border/60">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-8 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between lg:px-8">
          <p className="font-medium text-foreground">Atlas by Endless Technologies</p>
          <p>Continuity, boundaries and evidence.</p>
        </div>
      </footer>
    </div>
  );
}
