// Researcher Access — owner/admin console.
// Invite-only, individually revocable, fully evented through Steward.
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Copy, Eye, Loader2, Send, ShieldOff } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  inviteResearcher,
  listResearcherInvitations,
  revokeResearcherAccess,
  type ResearcherInvitationRow,
} from "@/modules/research-access";

export const Route = createFileRoute("/_app/more/researchers")({
  component: ResearcherAccessConsole,
  head: () => ({
    meta: [
      { title: "Researcher Access · Atlas" },
      { name: "description", content: "Invite, audit and revoke invite-only read-only researcher access to Atlas." },
      { property: "og:title", content: "Researcher Access · Atlas" },
      { property: "og:description", content: "Invite-only, read-only researcher access control for Atlas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function statusTone(status: string) {
  if (status === "accepted") return "bg-primary/15 text-primary border-primary/30";
  if (status === "revoked") return "bg-destructive/15 text-destructive border-destructive/30";
  return "bg-muted text-muted-foreground border-border/60";
}

function ResearcherAccessConsole() {
  const qc = useQueryClient();
  const list = useServerFn(listResearcherInvitations);
  const invite = useServerFn(inviteResearcher);
  const revoke = useServerFn(revokeResearcherAccess);

  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [institution, setInstitution] = useState("");
  const [busy, setBusy] = useState(false);

  const invitesQ = useQuery({
    queryKey: ["researcher_invitations"],
    queryFn: () => list() as Promise<ResearcherInvitationRow[]>,
  });

  const inviteLink = (token: string) =>
    `${typeof window !== "undefined" ? window.location.origin : ""}/research/accept/${token}`;

  const submit = async () => {
    setBusy(true);
    try {
      const row = (await invite({
        data: { email, invitee_name: name, institution, days: 30 },
      })) as ResearcherInvitationRow;
      await navigator.clipboard.writeText(inviteLink(row.token)).catch(() => {});
      toast.success("Invitation created", {
        description: "The invite link is on your clipboard — send it to the researcher.",
      });
      setEmail(""); setName(""); setInstitution("");
      void qc.invalidateQueries({ queryKey: ["researcher_invitations"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not create the invitation");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Researcher Access"
        subtitle="Invite-only · read-only · individually revocable"
      />
      <div className="px-4 pt-4 pb-28 space-y-5">
        <section className="rounded-2xl border border-border/60 bg-card/50 backdrop-blur-xl p-4 space-y-3">
          <div className="flex items-center gap-1.5 text-primary">
            <Eye className="h-4 w-4" />
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em]">Invite a researcher</h2>
          </div>
          <Input placeholder="researcher@university.edu" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Input placeholder="Name (optional)" value={name} onChange={(e) => setName(e.target.value)} />
          <Input placeholder="Institution (optional)" value={institution} onChange={(e) => setInstitution(e.target.value)} />
          <Button className="w-full" disabled={busy || !email} onClick={submit}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Create invitation
          </Button>
          <p className="text-[11px] text-muted-foreground leading-snug">
            Access is granted to that email only, expires in 30 days if unused, and never
            carries write, admin, deployment, spend or secret authority.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground px-1">
            Invitations &amp; standing
          </h2>
          {invitesQ.isLoading && <p className="text-[12px] text-muted-foreground px-1">Loading…</p>}
          {invitesQ.error && (
            <p className="text-[12px] text-destructive px-1">
              {(invitesQ.error as Error).message}
            </p>
          )}
          {(invitesQ.data ?? []).map((row) => (
            <div key={row.id} className="rounded-xl border border-border/60 bg-card/40 p-3 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium truncate">{row.invitee_name || row.email}</p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {row.email}{row.institution ? ` · ${row.institution}` : ""}
                  </p>
                </div>
                <Badge variant="outline" className={statusTone(row.status)}>{row.status}</Badge>
              </div>
              <p className="text-[10px] text-muted-foreground">
                Invited {new Date(row.created_at).toLocaleDateString()} · expires{" "}
                {new Date(row.expires_at).toLocaleDateString()}
                {row.accepted_at ? ` · accepted ${new Date(row.accepted_at).toLocaleDateString()}` : ""}
                {row.revoked_at ? ` · revoked ${new Date(row.revoked_at).toLocaleDateString()}` : ""}
              </p>
              <div className="flex gap-2">
                {row.status !== "revoked" && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1"
                      onClick={() => {
                        void navigator.clipboard.writeText(inviteLink(row.token));
                        toast.success("Invite link copied");
                      }}
                    >
                      <Copy className="h-3.5 w-3.5" /> Copy link
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1 text-destructive"
                      onClick={async () => {
                        try {
                          await revoke({ data: { invitation_id: row.id } });
                          toast.success("Researcher access revoked");
                          void qc.invalidateQueries({ queryKey: ["researcher_invitations"] });
                        } catch (e) {
                          toast.error(e instanceof Error ? e.message : "Could not revoke");
                        }
                      }}
                    >
                      <ShieldOff className="h-3.5 w-3.5" /> Revoke
                    </Button>
                  </>
                )}
              </div>
            </div>
          ))}
          {invitesQ.data?.length === 0 && (
            <p className="text-[12px] text-muted-foreground px-1">No researchers invited yet.</p>
          )}
        </section>
      </div>
    </div>
  );
}
