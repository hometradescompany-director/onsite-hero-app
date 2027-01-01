import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Boxes,
  Braces,
  Building2,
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
import { AtlasPublicHero } from "@/components/atlas-public/AtlasPublicHero";
import { AtlasAccessRequestForm } from "@/components/atlas-public/AtlasAccessRequestForm";
import { GITHUB_DEVELOPMENT_DESK } from "@/atlas/hub-directory";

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
      { property: "og:url", content: "https://endless-technologies.tech/" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://endless-technologies.tech/" }],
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

const ARCHITECTURE = [
  ["Identity", "Stable identity survives renames, moves and changing implementations."],
  ["Event spine", "Meaningful transitions remain attributable and replayable."],
  ["Governed contracts", "Versioned interfaces declare capabilities, compatibility and limits."],
  ["Gateway boundaries", "Every crossing keeps source, permission and consequence visible."],
] as const;

const PRODUCT_LIVE_BADGE =
  "border border-primary/35 bg-primary/5 px-2 py-1 font-mono text-[9px] font-medium uppercase tracking-[0.16em] text-primary";
const PRODUCT_SOON_BADGE =
  "border border-border/80 bg-muted/20 px-2 py-1 font-mono text-[9px] font-medium uppercase tracking-[0.16em] text-muted-foreground";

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
        <span className="grid h-9 w-9 shrink-0 place-items-center border border-border/70 bg-card/30 text-primary">
          <Icon className="h-4 w-4" aria-hidden />
        </span>
        <span className={badgeClass}>{product.status}</span>
      </div>
      <p className="mt-6 font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground/80">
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
    "group flex min-h-52 flex-col bg-background/95 p-5 text-left transition-colors duration-200 hover:bg-card/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:p-6";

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

  // Staff go straight to the chat; signed-out visitors sign in first and land on it.
  // Signed-in people without staff access cannot open Holons, so they are not offered it.
  const alice = isStaff ? "chat" : user ? "hidden" : "sign-in";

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
            <Button asChild variant="outline" size="sm">
              <a href="#request-access">Request access</a>
            </Button>
            <a
              href={GITHUB_DEVELOPMENT_DESK.href}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden items-center gap-1.5 px-2 py-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:inline-flex"
            >
              <Boxes className="h-3.5 w-3.5" aria-hidden />
              Development Desk
            </a>
            <Button asChild size="sm">
              <Link to={primary.to}>{loading ? "Loading…" : primary.label}</Link>
            </Button>
          </div>
        </div>
      </header>

      <main>
        <AtlasPublicHero primary={primary} loading={loading} alice={alice} />

        <AtlasAccessRequestForm />

        <section id="architecture" className="scroll-mt-20 border-b border-border/60 py-16 md:py-24">
          <div className="mx-auto max-w-6xl px-5 lg:px-8">
            <div className="grid gap-10 md:grid-cols-[0.78fr_1.22fr] md:items-start md:gap-14 lg:gap-20">
              <div className="max-w-md">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Architecture</p>
                <h2 className="mt-3 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
                  A host for boundaries, not a container for every truth.
                </h2>
              </div>
              <div className="grid gap-px border border-border bg-border sm:grid-cols-2">
                {ARCHITECTURE.map(([title, body]) => (
                  <article key={title} className="bg-background p-5 sm:p-6">
                    <p className="text-sm font-semibold">{title}</p>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">{body}</p>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="border-b border-border/60 py-16 md:py-24" aria-labelledby="capabilities-heading">
          <div className="mx-auto max-w-6xl px-5 lg:px-8">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Capabilities</p>
            <h2
              id="capabilities-heading"
              className="mt-3 max-w-xl text-3xl font-semibold leading-tight tracking-tight sm:text-4xl"
            >
              Preserve continuity without collapsing independence.
            </h2>
            <div className="mt-9 grid gap-px border border-border bg-border md:grid-cols-2 lg:mt-10 lg:grid-cols-4">
              {CAPABILITIES.map((capability) => {
                const Icon = capability.icon;
                return (
                  <article key={capability.title} className="min-h-56 bg-background p-5 sm:p-6">
                    <span className="grid h-9 w-9 place-items-center border border-border/70 bg-card/30 text-primary">
                      <Icon className="h-4 w-4" aria-hidden />
                    </span>
                    <h3 className="mt-9 text-lg font-semibold">{capability.title}</h3>
                    <p className="mt-2.5 text-sm leading-6 text-muted-foreground">{capability.body}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section
          id="products"
          className="scroll-mt-20 border-b border-border/60 py-16 md:py-24"
          aria-labelledby="products-heading"
        >
          <div className="mx-auto max-w-6xl px-5 lg:px-8">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              Products &amp; launch surfaces
            </p>
            <h2
              id="products-heading"
              className="mt-3 max-w-xl text-3xl font-semibold leading-tight tracking-tight sm:text-4xl"
            >
              Bounded products, federated through Atlas.
            </h2>
            <p className="mt-4 max-w-2xl text-sm leading-6 text-muted-foreground">
              Each surface keeps its own product truth. Atlas federates them through versioned
              contracts — access follows each product's own boundaries.
            </p>
            <div className="mt-9 grid gap-px border border-border bg-border md:grid-cols-2 lg:mt-10 lg:grid-cols-3">
              {PRODUCTS.map((product) => (
                <ProductCard key={product.name} product={product} />
              ))}
            </div>
          </div>
        </section>

        <section
          id="principles"
          className="scroll-mt-20 border-b border-border/60 bg-card/10 py-16 md:py-24"
        >
          <div className="mx-auto grid max-w-6xl gap-7 px-5 md:grid-cols-[0.45fr_1.55fr] md:gap-12 lg:px-8">
            <div className="flex items-start gap-3 text-primary">
              <Landmark className="mt-0.5 h-5 w-5" aria-hidden />
              <p className="text-xs font-semibold uppercase tracking-[0.2em]">Principles</p>
            </div>
            <div>
              <p className="max-w-3xl text-2xl font-medium leading-snug sm:text-3xl">
                Relationships before objects. Events before state. Preserve enough of the path to
                explain the present.
              </p>
              <p className="mt-5 max-w-2xl text-base leading-7 text-muted-foreground">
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
          <div className="flex flex-col items-start gap-1.5 sm:items-end">
            <p>Continuity, boundaries and evidence.</p>
            <Link
              to="/provenance"
              className="inline-flex items-center gap-1 text-[11px] text-muted-foreground/80 underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Architectural provenance
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
