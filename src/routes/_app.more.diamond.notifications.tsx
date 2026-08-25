// Diamond — notification channels. Webhooks (https, HMAC-signed) and email
// destinations subscribed to the closed Diamond event vocabulary, with a
// delivery ledger that records failures as plainly as successes.
import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Loader2, Mail, Trash2, Webhook } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/PageHeader";
import { HtcCard } from "@/components/htc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import {
  DIAMOND_NOTIFICATION_EVENTS,
  createDiamondNotificationChannel,
  deleteDiamondNotificationChannel,
  listDiamondNotifications,
  setDiamondNotificationChannelEnabled,
} from "@/modules/diamond";

export const Route = createFileRoute("/_app/more/diamond/notifications")({
  component: NotificationsConsole,
  head: () => ({
    meta: [
      { title: "Diamond notifications · Runs, assessments, remediation · Atlas" },
      {
        name: "description",
        content:
          "Configure signed https webhooks and email notifications for Diamond run starts, completed assessments and remediation verification outcomes.",
      },
      { property: "og:title", content: "Diamond notifications" },
      { property: "og:description", content: "Signed webhook and email delivery for Diamond security events, with a delivery ledger." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const KEY = ["diamond_notifications"];

function NotificationsConsole() {
  const qc = useQueryClient();
  const list = useServerFn(listDiamondNotifications);
  const create = useServerFn(createDiamondNotificationChannel);
  const toggle = useServerFn(setDiamondNotificationChannelEnabled);
  const remove = useServerFn(deleteDiamondNotificationChannel);

  const data = useQuery({ queryKey: KEY, queryFn: () => list() as Promise<any> });

  const [kind, setKind] = useState<"webhook" | "email">("webhook");
  const [label, setLabel] = useState("");
  const [destination, setDestination] = useState("");
  const [secret, setSecret] = useState("");
  const [events, setEvents] = useState<string[]>(["run.completed", "assessment.completed"]);

  const invalidate = () => void qc.invalidateQueries({ queryKey: KEY });

  const createChannel = useMutation({
    mutationFn: () => create({ data: { label, kind, destination, events, signingSecret: secret } }) as Promise<any>,
    onSuccess: () => {
      toast.success("Channel created");
      setLabel("");
      setDestination("");
      setSecret("");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const setEnabled = useMutation({
    mutationFn: (v: { channelId: string; enabled: boolean }) => toggle({ data: v }) as Promise<any>,
    onSuccess: invalidate,
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteChannel = useMutation({
    mutationFn: (channelId: string) => remove({ data: { channelId } }) as Promise<any>,
    onSuccess: () => {
      toast.success("Channel removed");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (data.isPending) {
    return (
      <div className="px-4 py-8 text-center">
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-primary" />
        <p className="mt-3 text-sm text-muted-foreground">Reading notification channels…</p>
      </div>
    );
  }
  if (data.isError) {
    return (
      <div className="px-4 py-8">
        <HtcCard variant="glass" className="mx-auto max-w-md p-5 text-center">
          <AlertTriangle className="mx-auto h-5 w-5 text-destructive" />
          <p className="mt-3 text-sm font-semibold">Notifications are not available to you</p>
          <p className="mt-1 text-[12px] text-muted-foreground">{(data.error as Error).message}</p>
        </HtcCard>
      </div>
    );
  }

  const channels = (data.data?.channels ?? []) as any[];
  const deliveries = (data.data?.deliveries ?? []) as any[];

  return (
    <div className="space-y-4 px-4 pb-24 pt-4">
      <PageHeader
        title="Notifications"
        subtitle="Where Diamond announces run starts, completed assessments and remediation outcomes."
        back="/more/diamond"
      />

      <HtcCard variant="glass" className="p-4">
        <h3 className="text-sm font-semibold">New channel</h3>
        <div className="mt-3 flex gap-2">
          {(["webhook", "email"] as const).map((k) => (
            <Button
              key={k}
              type="button"
              size="sm"
              variant={kind === k ? "default" : "outline"}
              className="rounded-lg"
              onClick={() => setKind(k)}
            >
              {k === "webhook" ? <Webhook className="mr-1.5 h-3.5 w-3.5" /> : <Mail className="mr-1.5 h-3.5 w-3.5" />}
              {k}
            </Button>
          ))}
        </div>

        <div className="mt-3 space-y-3">
          <div>
            <Label htmlFor="d-label" className="text-[11px]">Label</Label>
            <Input id="d-label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Security desk" className="mt-1" />
          </div>
          <div>
            <Label htmlFor="d-dest" className="text-[11px]">{kind === "webhook" ? "https endpoint" : "Email address"}</Label>
            <Input
              id="d-dest"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder={kind === "webhook" ? "https://example.com/hooks/diamond" : "security@example.com"}
              className="mt-1"
            />
          </div>
          {kind === "webhook" ? (
            <div>
              <Label htmlFor="d-secret" className="text-[11px]">Signing secret (optional)</Label>
              <Input
                id="d-secret"
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                placeholder="Used to HMAC-sign each delivery"
                className="mt-1"
              />
              <p className="mt-1 text-[11px] text-muted-foreground">
                When present, each delivery carries an <code>x-diamond-signature</code> header so your receiver can verify it.
              </p>
            </div>
          ) : null}

          <div>
            <p className="text-[11px] font-medium">Events</p>
            <div className="mt-1.5 space-y-1.5">
              {DIAMOND_NOTIFICATION_EVENTS.map((e) => {
                const on = events.includes(e.event);
                return (
                  <button
                    key={e.event}
                    type="button"
                    onClick={() => setEvents((prev) => (on ? prev.filter((x) => x !== e.event) : [...prev, e.event]))}
                    className={cn(
                      "w-full rounded-lg border px-2.5 py-2 text-left transition-colors",
                      on ? "border-primary/40 bg-primary/10" : "border-border/50 bg-card/40",
                    )}
                  >
                    <span className={cn("text-[12px] font-medium", on && "text-primary")}>{e.label}</span>
                    <span className="block text-[11px] leading-snug text-muted-foreground">{e.description}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <Button
            size="sm"
            className="w-full rounded-lg"
            disabled={createChannel.isPending}
            onClick={() => createChannel.mutate()}
          >
            {createChannel.isPending ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
            Create channel
          </Button>
        </div>
      </HtcCard>

      <HtcCard variant="glass" className="p-4">
        <h3 className="text-sm font-semibold">Channels</h3>
        {channels.length === 0 ? (
          <p className="mt-2 text-[12px] text-muted-foreground">No channels yet. Diamond still records everything it observes; nothing is announced.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {channels.map((c) => (
              <li key={c.id} className="rounded-lg border border-border/50 bg-card/40 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-medium">{c.label}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {c.kind} · {c.destination}
                      {c.signing_secret ? " · signed" : ""}
                    </p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {(c.events ?? []).map((e: string) => (
                        <Badge key={e} variant="outline" className="text-[10px]">{e}</Badge>
                      ))}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Switch
                      checked={Boolean(c.enabled)}
                      onCheckedChange={(v) => setEnabled.mutate({ channelId: c.id, enabled: v })}
                      aria-label="Channel enabled"
                    />
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7"
                      aria-label="Remove channel"
                      onClick={() => deleteChannel.mutate(c.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </HtcCard>

      <HtcCard variant="glass" className="p-4">
        <h3 className="text-sm font-semibold">Delivery ledger</h3>
        {deliveries.length === 0 ? (
          <p className="mt-2 text-[12px] text-muted-foreground">No deliveries attempted yet.</p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {deliveries.map((d) => (
              <li key={d.id} className="flex items-start justify-between gap-2 rounded-lg border border-border/50 bg-card/40 px-2.5 py-2">
                <div className="min-w-0">
                  <p className="truncate text-[12px] font-medium">{d.event}</p>
                  <p className="text-[11px] leading-snug text-muted-foreground">
                    {d.status}
                    {d.response_status ? ` · HTTP ${d.response_status}` : ""}
                    {d.error ? ` · ${d.error}` : ""}
                  </p>
                </div>
                <span className="shrink-0 text-[10px] text-muted-foreground/70">
                  {d.created_at ? new Date(d.created_at).toLocaleTimeString() : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </HtcCard>
    </div>
  );
}
