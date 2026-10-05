import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, FileText } from "lucide-react";

// Public, unauthenticated provenance notice.
//
// The canonical text lives in
// docs/legal/ARCHITECTURAL-DEVELOPMENTS-NOTICE-2026-10-05.md (mirrored from
// the Atlas GitHub repository). This page renders that exact text; wording
// here must not drift from the document.
export const Route = createFileRoute("/provenance")({
  head: () => ({
    meta: [
      { title: "Architectural Provenance — Atlas" },
      {
        name: "description",
        content:
          "Public intellectual property reservation and notice of intended architectural developments — Holonata / Codex and Hub Relations Syntax.",
      },
      { property: "og:title", content: "Architectural Provenance — Atlas" },
      {
        property: "og:description",
        content:
          "Public IP reservation and notice of intended architectural developments — Holonata / Codex and Hub Relations Syntax.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://hometradesco.com.au/provenance" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://hometradesco.com.au/provenance" }],
  }),
  component: ProvenancePage,
});

function Eyebrow({ children }: { children: string }) {
  return (
    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">{children}</p>
  );
}

function Body({ children }: { children: React.ReactNode }) {
  return <p className="leading-7 text-foreground/85">{children}</p>;
}

function ProvenancePage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="safe-top relative z-20 border-b border-border/60 bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 lg:px-8">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-semibold uppercase focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Atlas home"
          >
            <span className="grid h-7 w-7 place-items-center border border-primary/40 text-primary">
              <FileText className="h-3.5 w-3.5" aria-hidden />
            </span>
            <span>Atlas</span>
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
            Back to Atlas
          </Link>
        </div>
      </header>

      <main>
        <article className="mx-auto max-w-3xl px-5 py-12 md:py-16 lg:px-8">
          <Eyebrow>Atlas · Endless Technologies — public notice</Eyebrow>
          <h1 className="mt-4 text-2xl font-semibold leading-snug tracking-tight sm:text-3xl md:text-4xl">
            Public Intellectual Property Reservation &amp; Notice of Intended Architectural
            Developments
          </h1>
          <p className="mt-4 font-mono text-xs uppercase tracking-[0.16em] text-muted-foreground">
            5 October 2026 | Version 0.2
          </p>
          <div className="mt-8 space-y-5 border-l-2 border-primary/50 pl-4">
            <Body>
              This statement establishes a public, dated record of architectural directions and
              development programmes I intend to pursue.
            </Body>
            <Body>
              It is not a claim over underlying fields, technologies or general ideas. My claim
              concerns the particular systems, architectures, implementations, combinations and
              developments I originate, to the extent recognised by applicable law.
            </Body>
          </div>

          <section className="mt-12" aria-labelledby="developments-heading">
            <h2
              id="developments-heading"
              className="text-xl font-semibold tracking-tight sm:text-2xl"
            >
              Current architectural developments
            </h2>

            <div className="mt-8 space-y-8">
              <section aria-labelledby="holonata-heading">
                <h3 id="holonata-heading" className="text-lg font-semibold">
                  Holonata / Codex
                </h3>
                <div className="mt-3 space-y-4">
                  <Body>
                    A proposed information and embedding environment for AI and other highly
                    capable digital systems.
                  </Body>
                  <Body>
                    It is intended to provide machine-native representations of relationships,
                    context, events, entities, hierarchy, state and other structured information.
                    The name and technical specification remain under development.
                  </Body>
                </div>
              </section>

              <section aria-labelledby="hub-relations-heading">
                <h3 id="hub-relations-heading" className="text-lg font-semibold">
                  Hub Relations Syntax
                </h3>
                <div className="mt-3 space-y-4">
                  <Body>
                    A proposed service and information environment for developing new forms of
                    interaction between users, user bases, tools, agents and other entities across
                    existing technical domains.
                  </Body>
                  <Body>
                    The work is concerned with the architectural constraints and opportunities
                    created by the capabilities and cohesion of established systems, including
                    databases, APIs, networks, cloud infrastructure and related technologies. It
                    is not limited to adapting or virtualising existing components; it concerns
                    the development of new architectures, drivers and environments.
                  </Body>
                  <Body>
                    The Hub concept predates Atlas and forms part of a longer personal development
                    history.
                  </Body>
                </div>
              </section>
            </div>
          </section>

          <section className="mt-12" aria-labelledby="reservation-heading">
            <h2 id="reservation-heading" className="text-xl font-semibold tracking-tight sm:text-2xl">
              Provenance and reservation
            </h2>
            <div className="mt-4 space-y-4">
              <Body>
                I have, over many years, developed software concepts, architectures, methodologies
                and systems through practical experience, technical experimentation, design,
                research and independent development.
              </Body>
              <Body>
                Some of that work has been public or accessible through third-party platforms,
                repositories, services, collaborations and other technical environments.
              </Body>
              <Body>
                Access does not automatically constitute permission to commercially exploit,
                reproduce, incorporate, derive from or otherwise appropriate original work beyond
                the rights actually granted.
              </Body>
              <Body>
                I have previously observed similarities between my work and subsequent
                developments elsewhere. I am not presently alleging infringement, unauthorised use
                or causal copying, and this document is not intended to initiate such an
                investigation.
              </Body>
              <Body>
                It does, however, expressly preserve my ability to investigate and pursue such
                matters should reliable evidence establish them in the future.
              </Body>
            </div>
          </section>

          <section className="mt-12" aria-labelledby="intend-heading">
            <h2 id="intend-heading" className="text-xl font-semibold tracking-tight sm:text-2xl">
              How I intend to work
            </h2>
            <div className="mt-4 space-y-4">
              <Body>
                My objective is to develop useful systems through legitimate collaboration,
                licensing, implementation, hosting and commercial use, including broad
                non-exclusive access where appropriate.
              </Body>
              <Body>What I want in return is straightforward:</Body>
              <Body>
                <strong className="font-semibold text-foreground">
                  legitimate provenance, fair dealing, and the ability for the creator to retain a
                  livelihood from what they create.
                </strong>
              </Body>
              <Body>
                I am deliberately putting these intentions on record before the next stage of
                development begins.
              </Body>
              <Body>
                It is a record of{" "}
                <strong className="font-semibold text-foreground">
                  what I am intending to build, the provenance of that intention, and my
                  reservation of rights in the original work that follows.
                </strong>
              </Body>
              <Body>
                <strong className="font-semibold text-foreground">
                  Contribute the learning. Retain the livelihood.
                </strong>
              </Body>
              <Body>
                This notice does not claim ownership over ideas merely because they are described
                here, nor does it diminish the rights of others in their own pre-existing or
                independently developed work. It should be read alongside any applicable licence,
                contract, proprietary notice or other governing instrument.
              </Body>
            </div>
          </section>
        </article>
      </main>

      <footer className="border-t border-border/60">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-8 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between lg:px-8">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 font-medium text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Atlas by Endless Technologies
          </Link>
          <p>A public, dated record. Version 0.2, 5 October 2026.</p>
        </div>
      </footer>
    </div>
  );
}
