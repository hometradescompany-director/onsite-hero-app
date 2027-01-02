import { useEffect, useState } from "react";
import { useCommercialHubOffers } from "./useCommercialHubOffers";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { submitAtlasAccessRequest } from "@/lib/atlas-access-request.functions";

export function AtlasAccessRequestForm() {
  const catalogue = useCommercialHubOffers();
  const [profile, setProfile] = useState("");
  const [requestedProfile, setRequestedProfile] = useState("");
  useEffect(() => {
    setRequestedProfile(new URLSearchParams(window.location.search).get("hub") ?? "");
  }, []);
  const selectedKey = profile || requestedProfile;
  const selectedOffer = catalogue.data?.find((offer) => offer.key === selectedKey);
  const submit = useServerFn(submitAtlasAccessRequest);
  const mutation = useMutation({ mutationFn: submit, retry: false });
  return (
    <section
      id="request-access"
      aria-labelledby="access-heading"
      className="scroll-mt-20 border-b border-border/60 py-16 md:py-24"
    >
      <div className="mx-auto grid max-w-6xl gap-10 px-5 md:grid-cols-2 lg:px-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            For businesses and teams
          </p>
          <h2
            id="access-heading"
            className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl"
          >
            Request access to Atlas
          </h2>
          <p className="mt-4 max-w-md text-base leading-7 text-muted-foreground">
            Tell us what your business needs to coordinate its services, workflows, agents and
            approvals.
          </p>
          <p className="mt-4 text-sm text-muted-foreground">
            This is a request, not an automatic account or access grant. We’ll use these details to
            respond to your request.
          </p>
        </div>
        {mutation.isSuccess ? (
          <div role="status" className="rounded-xl border border-primary/30 bg-primary/5 p-6">
            <h3 className="text-lg font-semibold">Your access request is saved.</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Thank you for telling us about your team. Access still requires review.
            </p>
          </div>
        ) : (
          <form
            aria-label="Request Atlas access"
            className="space-y-5 rounded-xl border border-border bg-card p-6"
            onSubmit={(event) => {
              event.preventDefault();
              if (mutation.isPending || (selectedKey && !selectedOffer)) return;
              const fields = new FormData(event.currentTarget);
              mutation.mutate({
                data: {
                  ...(selectedOffer ? { commercialHubKey: selectedOffer.key } : {}),
                  name: String(fields.get("name") ?? ""),
                  email: String(fields.get("email") ?? ""),
                  team: String(fields.get("team") ?? ""),
                  message: String(fields.get("message") ?? ""),
                  trap: String(fields.get("trap") ?? ""),
                },
              });
            }}
          >
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="access-name">Your name</Label>
                <Input id="access-name" name="name" autoComplete="name" required maxLength={120} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="access-email">Email address</Label>
                <Input
                  id="access-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="access-team">Team or organisation</Label>
              <Input
                id="access-team"
                name="team"
                autoComplete="organization"
                required
                maxLength={160}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="access-profile">Commercial profile (optional)</Label>
              <select
                id="access-profile"
                name="commercial-profile"
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                value={selectedOffer?.key ?? ""}
                onChange={(event) => {
                  setProfile(event.target.value);
                  setRequestedProfile("");
                }}
                disabled={!catalogue.isSuccess}
              >
                <option value="">General Atlas access</option>
                {(catalogue.data ?? []).map((offer) => (
                  <option key={offer.key} value={offer.key}>
                    {offer.label} — {offer.sectorLabel}
                  </option>
                ))}
              </select>
              {catalogue.isLoading && (
                <p className="text-xs text-muted-foreground" role="status">
                  Loading profiles…
                </p>
              )}
              {catalogue.isError && (
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground" role="alert">
                    Profiles unavailable. Retry to choose a profile or request general access.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={catalogue.isFetching}
                    onClick={() => {
                      void catalogue.refetch();
                    }}
                  >
                    {catalogue.isFetching ? "Retrying profiles…" : "Retry loading profiles"}
                  </Button>
                </div>
              )}
              {catalogue.isSuccess && requestedProfile && !selectedOffer && (
                <p className="text-xs text-muted-foreground" role="alert">
                  That profile is unavailable. Select another or request general access.
                </p>
              )}
              {selectedKey && !selectedOffer && !catalogue.isLoading && (
                <button
                  type="button"
                  className="text-sm text-primary underline"
                  onClick={() => {
                    setRequestedProfile("");
                    setProfile("");
                  }}
                >
                  Continue with general access
                </button>
              )}
              {selectedOffer && (
                <p className="text-xs text-muted-foreground">{selectedOffer.offerSummary}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="access-message">What would you like to use Atlas for?</Label>
              <Textarea
                id="access-message"
                name="message"
                required
                maxLength={selectedOffer ? 1800 : 2000}
                rows={4}
              />
              <p className="text-xs text-muted-foreground">
                Business requirements only. Choose profiles above rather than typing a profile
                heading. Do not include patient, learner, payment or other sensitive records.
              </p>
            </div>
            <div hidden aria-hidden="true">
              <label htmlFor="access-trap">Leave this empty</label>
              <input
                id="access-trap"
                name="trap"
                tabIndex={-1}
                autoComplete="off"
                maxLength={200}
              />
            </div>
            {mutation.isError && (
              <p role="alert" className="text-sm text-destructive">
                Your request could not be saved. Please try again.
              </p>
            )}
            <Button
              type="submit"
              disabled={mutation.isPending || Boolean(selectedKey && !selectedOffer)}
              className="w-full"
            >
              {mutation.isPending ? "Saving request…" : "Request access"}
            </Button>
          </form>
        )}
      </div>
    </section>
  );
}
