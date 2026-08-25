// Researcher invitation acceptance. Grants only the read-only researcher role
// to the signed-in account whose email matches the invitation.
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { Eye, LogIn, Loader2, CheckCircle2, XCircle } from "lucide-react";
import { useAuth } from "@/features/auth/AuthProvider";
import { acceptResearcherInvitation } from "@/modules/research-access";

export const Route = createFileRoute("/research/accept/$token")({
  component: AcceptInvite,
  head: () => ({
    meta: [
      { title: "Accept Researcher Access · Atlas" },
      { name: "description", content: "Activate invite-only, read-only researcher access to the Atlas holonarchy." },
      { property: "og:title", content: "Accept Researcher Access · Atlas" },
      { property: "og:description", content: "Activate invite-only, read-only researcher access to Atlas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
});

function AcceptInvite() {
  const { token } = Route.useParams();
  const { user, loading, isResearcher, refreshRoles } = useAuth();
  const nav = useNavigate();
  const accept = useServerFn(acceptResearcherInvitation);
  const [state, setState] = useState<"idle" | "working" | "done" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (loading || !user || state !== "idle") return;
    setState("working");
    accept({ data: { token } })
      .then(async () => {
        await refreshRoles();
        setState("done");
      })
      .catch((e: unknown) => {
        setMessage(e instanceof Error ? e.message : "Could not accept this invitation.");
        setState("error");
      });
  }, [loading, user, state, token, accept, refreshRoles]);

  return (
    <div className="min-h-screen grid place-items-center bg-background px-5">
      <div className="w-full max-w-sm rounded-2xl border border-border/60 bg-card/50 backdrop-blur-xl p-5 space-y-4 text-center">
        <div className="flex items-center justify-center gap-1.5 text-primary">
          <Eye className="h-4 w-4" />
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em]">Researcher Access</span>
        </div>

        {!user && !loading && (
          <>
            <h1 className="text-lg font-semibold">Sign in to activate access</h1>
            <p className="text-[12px] text-muted-foreground leading-snug">
              Researcher access is individual. Sign in (or create an account) with the exact
              email address your invitation was sent to, then return to this link.
            </p>
            <Link
              to="/login"
              search={{ next: `/research/accept/${token}` }}
              className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-primary/40 bg-primary/10 px-3 py-2.5 text-[12px] font-semibold text-primary hover:bg-primary/20 transition"
            >
              <LogIn className="h-4 w-4" /> Sign in
            </Link>
          </>
        )}

        {(loading || state === "working") && (
          <p className="flex items-center justify-center gap-2 text-[12px] text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Activating researcher access…
          </p>
        )}

        {state === "done" && (
          <>
            <CheckCircle2 className="h-6 w-6 text-primary mx-auto" />
            <h1 className="text-lg font-semibold">Researcher Mode · Read Only</h1>
            <p className="text-[12px] text-muted-foreground leading-snug">
              You can explore Atlas maps, the Software Hub, registries, relationships, events,
              provenance and continuity views. Nothing you open can be changed.
            </p>
            <button
              onClick={() => nav({ to: "/atlas/map" })}
              className="w-full rounded-xl border border-primary/40 bg-primary/10 px-3 py-2.5 text-[12px] font-semibold text-primary hover:bg-primary/20 transition"
            >
              Enter Atlas
            </button>
          </>
        )}

        {state === "error" && (
          <>
            <XCircle className="h-6 w-6 text-destructive mx-auto" />
            <h1 className="text-lg font-semibold">Invitation not accepted</h1>
            <p className="text-[12px] text-muted-foreground leading-snug">{message}</p>
            {isResearcher && (
              <button
                onClick={() => nav({ to: "/atlas/map" })}
                className="w-full rounded-xl border border-border/60 px-3 py-2.5 text-[12px] font-semibold hover:text-foreground transition"
              >
                You already have researcher access — enter Atlas
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
