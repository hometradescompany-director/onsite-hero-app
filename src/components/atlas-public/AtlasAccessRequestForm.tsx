import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { submitAtlasAccessRequest } from "@/lib/atlas-access-request.functions";

export function AtlasAccessRequestForm() {
  const submit = useServerFn(submitAtlasAccessRequest);
  const mutation = useMutation({ mutationFn: submit, retry: false });
  return <section id="request-access" aria-labelledby="access-heading" className="scroll-mt-20 border-b border-border/60 py-16 md:py-24">
    <div className="mx-auto grid max-w-6xl gap-10 px-5 md:grid-cols-2 lg:px-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">For teams running AI agents</p>
        <h2 id="access-heading" className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Request access to Atlas</h2>
        <p className="mt-4 max-w-md text-base leading-7 text-muted-foreground">Explore a living log of actions, relationships and evidence. Tell us what your team needs to understand about its agents and approvals.</p>
        <p className="mt-4 text-sm text-muted-foreground">This is a request, not an automatic account or access grant. We’ll use these details to respond to your request.</p>
      </div>
      {mutation.isSuccess ? <div role="status" className="rounded-xl border border-primary/30 bg-primary/5 p-6">
        <h3 className="text-lg font-semibold">Your access request is saved.</h3>
        <p className="mt-2 text-sm text-muted-foreground">Thank you for telling us about your team. Access still requires review.</p>
      </div> : <form aria-label="Request Atlas access" className="space-y-5 rounded-xl border border-border bg-card p-6" onSubmit={(event) => {
        event.preventDefault();
        if (mutation.isPending) return;
        const fields = new FormData(event.currentTarget);
        mutation.mutate({ data: { name: String(fields.get("name") ?? ""), email: String(fields.get("email") ?? ""), team: String(fields.get("team") ?? ""), message: String(fields.get("message") ?? ""), trap: String(fields.get("trap") ?? "") } });
      }}>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2"><Label htmlFor="access-name">Your name</Label><Input id="access-name" name="name" autoComplete="name" required maxLength={120} /></div>
          <div className="space-y-2"><Label htmlFor="access-email">Email address</Label><Input id="access-email" name="email" type="email" autoComplete="email" required maxLength={254} /></div>
        </div>
        <div className="space-y-2"><Label htmlFor="access-team">Team or organisation</Label><Input id="access-team" name="team" autoComplete="organization" required maxLength={160} /></div>
        <div className="space-y-2"><Label htmlFor="access-message">What would you like to use Atlas for?</Label><Textarea id="access-message" name="message" required maxLength={2000} rows={4} /></div>
        <div hidden aria-hidden="true"><label htmlFor="access-trap">Leave this empty</label><input id="access-trap" name="trap" tabIndex={-1} autoComplete="off" maxLength={200} /></div>
        {mutation.isError && <p role="alert" className="text-sm text-destructive">Your request could not be saved. Please try again.</p>}
        <Button type="submit" disabled={mutation.isPending} className="w-full">{mutation.isPending ? "Saving request…" : "Request access"}</Button>
      </form>}
    </div>
  </section>;
}
