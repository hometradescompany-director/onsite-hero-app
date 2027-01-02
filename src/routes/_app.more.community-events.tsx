// Community & Events — synthetic pilot. Fictional people, example events and
// example leads only. Everything is kept in this browser, per signed-in person
// and active organisation; nothing here reaches the CRM, a database or anyone.
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useId, useState, type FormEvent } from "react";
import { PageHeader } from "@/components/PageHeader";
import { Boundary, Chip, Panel, consoleHead } from "@/components/module-console/ConsoleKit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/features/auth/AuthProvider";
import { listMyOrganisations } from "@/modules/tenancy/lib/tenancy.functions";
import {
  HUBS,
  MAX_CAPACITY,
  ROSTER,
  RSVP_STATUSES,
  cancelRsvp,
  checkIn,
  convertToLead,
  createEvent,
  editEvent,
  deleteEvent,
  emptyState,
  eventCounts,
  exampleState,
  findRsvp,
  leadId,
  parseSaved,
  removeLead,
  serialise,
  setFollowUpOptIn,
  setRsvp,
  storageKey,
  undoCheckIn,
  validateEventInput,
  type CommunityEvent,
  type CommunityState,
  type EventInput,
  type Result,
} from "@/features/community-events/store";

export const Route = createFileRoute("/_app/more/community-events")({
  validateSearch: (search: Record<string, unknown>): { event?: string } => {
    const event = search["event"];
    return typeof event === "string" && event ? { event } : {};
  },
  component: CommunityEventsScreen,
  head: () =>
    consoleHead(
      "Community & Events",
      "Synthetic pilot: plan example events, manage replies and check-ins for fictional people, and turn opted-in attendees into example leads.",
    ),
});

const hubLabel = (id: string) => HUBS.find((h) => h.id === id)?.label ?? id;
const personOf = (id: string) => ROSTER.find((p) => p.id === id);
const STATUS_LABEL = { going: "Going", maybe: "Maybe", declined: "Declined" } as const;

function formatWhen(startsAt: string, endsAt: string) {
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return "Date not set";
  const day = start.toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const time = (d: Date) => d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return `${day} · ${time(start)} – ${time(end)}`;
}

function CommunityEventsScreen() {
  const { user } = useAuth();
  const search = Route.useSearch();
  const fetchOrgs = useServerFn(listMyOrganisations);
  const orgs = useQuery({
    queryKey: ["tenancy", "my-organisations", user?.id ?? "none"],
    queryFn: () => fetchOrgs(),
    enabled: !!user,
  });
  const activeOrg = orgs.data?.find((o) => o.active);
  const key = user && activeOrg ? storageKey(user.id, activeOrg.id) : null;

  const [state, setState] = useState<CommunityState | null>(null);
  const [notice, setNotice] = useState<{ tone: "error" | "info"; text: string } | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);

  // Load this person's saved copy for this organisation, on this device.
  useEffect(() => {
    if (!key) return;
    let raw: string | null = null;
    let readable = true;
    try {
      raw = window.localStorage.getItem(key);
    } catch {
      readable = false;
    }
    const loaded = parseSaved(raw);
    setState(loaded.state);
    setSaveFailed(!readable);
    setNotice(
      loaded.status === "unreadable"
        ? {
            tone: "error",
            text: "The saved copy on this device could not be read, so the examples were loaded instead. Nothing is overwritten until you make a change.",
          }
        : null,
    );
  }, [key]);

  const commit = useCallback(
    (next: CommunityState) => {
      setState(next);
      if (!key) return;
      try {
        window.localStorage.setItem(key, serialise(next));
        setSaveFailed(false);
      } catch {
        setSaveFailed(true);
      }
    },
    [key],
  );

  const apply = useCallback(
    (result: Result) => {
      if (!result.ok) {
        setNotice({ tone: "error", text: result.error });
        return false;
      }
      setNotice(result.note ? { tone: "info", text: result.note } : null);
      if (!result.note) commit(result.state);
      return true;
    },
    [commit],
  );

  const selected =
    state && search.event ? state.events.find((e) => e.id === search.event) : undefined;

  return (
    <div>
      <PageHeader
        title="Community & Events"
        subtitle="Synthetic pilot · saved on this device only"
        back={search.event ? "/more/community-events" : "/more"}
      />
      <div className="mx-auto max-w-3xl space-y-4 p-4 [overflow-wrap:anywhere]">
        <Boundary>
          <strong className="text-foreground">Demo data, device-only.</strong> The people, events
          and leads here are made up. Changes are kept in this browser for your sign-in and{" "}
          {activeOrg ? (
            <span className="text-foreground">{activeOrg.name}</span>
          ) : (
            "your active organisation"
          )}{" "}
          — they are not shared with your team, not sent to anyone and never added to the real lead
          pipeline. Clearing browser data removes them.
        </Boundary>

        {notice && (
          <p
            role={notice.tone === "error" ? "alert" : "status"}
            data-testid="ce-notice"
            className={
              notice.tone === "error"
                ? "rounded-xl border border-warning/40 bg-warning/10 p-3 text-[12px]"
                : "rounded-xl border border-border/60 p-3 text-[12px] text-muted-foreground"
            }
          >
            {notice.text}
          </p>
        )}
        {saveFailed && (
          <p
            role="alert"
            className="rounded-xl border border-warning/40 bg-warning/10 p-3 text-[12px]"
          >
            This browser would not save your changes (storage is blocked or full). They will be lost
            when you leave this page.
          </p>
        )}

        {orgs.isError ? (
          <Panel title="Could not confirm your organisation">
            <p className="text-[12px] text-muted-foreground">
              Your organisation could not be loaded, so nothing was opened.
            </p>
            <Button size="sm" variant="outline" onClick={() => orgs.refetch()}>
              Try again
            </Button>
          </Panel>
        ) : orgs.isPending ? (
          <p role="status" className="text-[12px] text-muted-foreground">
            Loading…
          </p>
        ) : !activeOrg ? (
          <Panel title="Choose an organisation first">
            <p className="text-[12px] text-muted-foreground">
              Events are kept separately for each organisation. Pick your active organisation, then
              come back.
            </p>
          </Panel>
        ) : !state ? (
          <p role="status" className="text-[12px] text-muted-foreground">
            Loading…
          </p>
        ) : search.event ? (
          selected ? (
            <EventDetail key={selected.id} event={selected} state={state} apply={apply} />
          ) : (
            <Panel title="Event not found">
              <p className="text-[12px] text-muted-foreground">
                This event is not saved on this device for this organisation.
              </p>
              <Link
                to="/more/community-events"
                className="text-[12px] font-medium text-primary underline"
              >
                Back to all events
              </Link>
            </Panel>
          )
        ) : (
          <>
            <EventList state={state} />
            <EventForm state={state} apply={apply} />
            <LeadList state={state} apply={apply} />
            <Panel title="Start over" hint="Only affects the copy on this device.">
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    commit(exampleState());
                    setNotice({ tone: "info", text: "Examples restored." });
                  }}
                >
                  Restore examples
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    commit(emptyState());
                    setNotice({ tone: "info", text: "Everything cleared." });
                  }}
                >
                  Clear everything
                </Button>
              </div>
            </Panel>
          </>
        )}
      </div>
    </div>
  );
}

function Counts({ state, eventId }: { state: CommunityState; eventId: string }) {
  const c = eventCounts(state, eventId);
  const items: [string, number][] = [
    ["Going", c.going],
    ["Maybe", c.maybe],
    ["Declined", c.declined],
    ["Checked in", c.checkedIn],
    ["Leads", c.leads],
    ["Spots left", c.spotsLeft],
  ];
  return (
    <dl className="grid grid-cols-3 gap-1.5 sm:grid-cols-6" data-testid={`ce-counts-${eventId}`}>
      {items.map(([label, value]) => (
        <div key={label} className="rounded-lg border border-border/60 px-2 py-1.5 text-center">
          <dt className="text-[10px] text-muted-foreground">{label}</dt>
          <dd className="text-[14px] font-semibold tabular-nums" data-count={label}>
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function DemoTag() {
  return (
    <span className="shrink-0 rounded-md border border-info/40 bg-info/10 px-1.5 py-0.5 text-[10px] font-medium">
      Example
    </span>
  );
}

function EventList({ state }: { state: CommunityState }) {
  const events = [...state.events].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  return (
    <Panel title="Events" hint="Open an event to manage replies, check-ins and follow-up.">
      {events.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border/60 p-4 text-center text-[12px] text-muted-foreground">
          No events yet. Create one below, or restore the examples.
        </p>
      ) : (
        <ul className="space-y-2">
          {events.map((e) => (
            <li key={e.id} className="rounded-xl border border-border/60 p-3 space-y-2">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                <div className="min-w-0">
                  <Link
                    to="/more/community-events"
                    search={{ event: e.id }}
                    className="block text-[13.5px] font-semibold leading-snug underline-offset-2 hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary/60 rounded"
                  >
                    {e.title}
                  </Link>
                  <p className="text-[11.5px] text-muted-foreground">
                    {hubLabel(e.hub)} · {e.venue}
                  </p>
                  <p className="text-[11.5px] text-muted-foreground">
                    {formatWhen(e.startsAt, e.endsAt)} · capacity {e.capacity}
                  </p>
                </div>
                {e.demo && <DemoTag />}
              </div>
              <Counts state={state} eventId={e.id} />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

const BLANK: EventInput = {
  title: "",
  hub: "htc",
  venue: "",
  startsAt: "",
  endsAt: "",
  capacity: "",
};

function EventForm({
  state,
  apply,
  current,
  onDone,
}: {
  current?: CommunityEvent;
  onDone?: () => void;
  state: CommunityState;
  apply: (r: Result) => boolean;
}) {
  const [form, setForm] = useState<EventInput>(current ?? BLANK);
  const [errors, setErrors] = useState<Partial<Record<keyof EventInput, string>>>({});
  const uid = useId();
  const set = (field: keyof EventInput) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const found = validateEventInput(form);
    if (current && !found.capacity && Number(form.capacity) < eventCounts(state, current.id).going)
      found.capacity = "Capacity cannot be lower than the number of confirmed guests.";
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    if (current) {
      if (apply(editEvent(state, current.id, form))) onDone?.();
      return;
    }
    if (apply(createEvent(state, form, `evt-${crypto.randomUUID()}`))) setForm(BLANK);
  };

  const field = (
    name: keyof EventInput,
    label: string,
    props: React.ComponentProps<typeof Input>,
  ) => {
    const id = `${uid}-${name}`;
    const error = errors[name];
    return (
      <div className="space-y-1 min-w-0">
        <Label htmlFor={id} className="text-[11.5px]">
          {label}
        </Label>
        <Input
          id={id}
          value={String(form[name])}
          onChange={set(name)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          {...props}
        />
        {error && (
          <p id={`${id}-error`} role="alert" className="text-[11px] text-warning">
            {error}
          </p>
        )}
      </div>
    );
  };

  const hubId = `${uid}-hub`;
  return (
    <Panel title={current ? "Edit event" : "Create an event"} hint="Saved on this device only.">
      <form onSubmit={submit} noValidate className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          {field("title", "Title", { maxLength: 80, autoComplete: "off" })}
        </div>
        <div className="space-y-1 min-w-0">
          <Label htmlFor={hubId} className="text-[11.5px]">
            Hub
          </Label>
          <select
            id={hubId}
            value={form.hub}
            onChange={set("hub")}
            className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary/60"
          >
            {HUBS.map((h) => (
              <option key={h.id} value={h.id}>
                {h.label}
              </option>
            ))}
          </select>
          {errors.hub && (
            <p role="alert" className="text-[11px] text-warning">
              {errors.hub}
            </p>
          )}
        </div>
        {field("venue", "Venue", { maxLength: 120, autoComplete: "off" })}
        {field("startsAt", "Starts", { type: "datetime-local" })}
        {field("endsAt", "Ends", { type: "datetime-local" })}
        {field("capacity", "Capacity", {
          type: "number",
          inputMode: "numeric",
          min: 1,
          max: MAX_CAPACITY,
          step: 1,
        })}
        <div className="sm:col-span-2">
          <Button type="submit" size="sm">
            {current ? "Save changes" : "Create event"}
          </Button>
          {current && (
            <Button type="button" variant="ghost" size="sm" onClick={onDone}>
              Cancel edit
            </Button>
          )}
        </div>
      </form>
    </Panel>
  );
}

function EventDetail({
  event,
  state,
  apply,
}: {
  event: CommunityEvent;
  state: CommunityState;
  apply: (r: Result) => boolean;
}) {
  const navigate = Route.useNavigate();
  const [mode, setMode] = useState<"view" | "edit" | "delete">("view");
  const counts = eventCounts(state, event.id);
  const cancel = () => setMode("view");
  const now = () => new Date().toISOString();
  return (
    <>
      <Panel title={event.title} hint={`${hubLabel(event.hub)} · ${event.venue}`}>
        <div className="flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground">
          <span>
            {formatWhen(event.startsAt, event.endsAt)} · capacity {event.capacity}
          </span>
          {event.demo && <DemoTag />}
        </div>
        <Counts state={state} eventId={event.id} />
      </Panel>

      {mode === "edit" ? (
        <EventForm current={event} state={state} apply={apply} onDone={cancel} />
      ) : mode === "delete" ? (
        <section role="alert" className="space-y-3 rounded-xl border border-destructive p-4">
          <h2 className="font-semibold">Delete “{event.title}”?</h2>
          <p className="text-sm">
            This removes this event and its {counts.going + counts.maybe + counts.declined} replies,{" "}
            {counts.checkedIn} check-ins and {counts.leads} example leads from this browser. This
            cannot be undone.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={cancel}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => {
                if (apply(deleteEvent(state, event.id)))
                  void navigate({ search: {}, replace: true });
              }}
            >
              Confirm deletion
            </Button>
          </div>
        </section>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => setMode("edit")}>
            Edit event
          </Button>
          <Button size="sm" variant="destructive" onClick={() => setMode("delete")}>
            Delete event
          </Button>
        </div>
      )}

      <Panel
        title="Guest roster"
        hint="Fictional people. Set a reply, check in guests who are going, and record follow-up consent."
      >
        <ul className="space-y-2">
          {ROSTER.map((person) => {
            const rsvp = findRsvp(state, event.id, person.id);
            const isLead = state.leads.some((l) => l.id === leadId(event.id, person.id));
            const optId = `opt-${event.id}-${person.id}`;
            return (
              <li
                key={person.id}
                data-testid={`ce-person-${person.id}`}
                className="rounded-xl border border-border/60 p-3 space-y-2"
              >
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold truncate">{person.name}</p>
                  <p className="text-[11px] text-muted-foreground truncate">{person.note}</p>
                  <p
                    className="text-[11.5px] font-medium mt-0.5"
                    data-testid={`ce-status-${person.id}`}
                  >
                    {rsvp ? STATUS_LABEL[rsvp.status] : "No reply"}
                    {rsvp?.checkedInAt ? " · checked in" : ""}
                    {isLead ? " · lead" : ""}
                  </p>
                </div>
                <div
                  role="group"
                  aria-label={`Reply for ${person.name}`}
                  className="flex flex-wrap gap-1.5"
                >
                  {RSVP_STATUSES.map((status) => (
                    <Chip
                      key={status}
                      on={rsvp?.status === status}
                      onClick={() => apply(setRsvp(state, event.id, person.id, status))}
                    >
                      {STATUS_LABEL[status]}
                    </Chip>
                  ))}
                  {rsvp && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-9 text-[11.5px]"
                      onClick={() => apply(cancelRsvp(state, event.id, person.id))}
                    >
                      Cancel reply
                    </Button>
                  )}
                </div>
                {rsvp?.status === "going" && (
                  <div className="flex flex-wrap items-center gap-2">
                    {rsvp.checkedInAt ? (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-9 text-[11.5px]"
                        onClick={() => apply(undoCheckIn(state, event.id, person.id))}
                      >
                        Undo check-in
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        className="h-9 text-[11.5px]"
                        onClick={() => apply(checkIn(state, event.id, person.id, now()))}
                      >
                        Check in
                      </Button>
                    )}
                  </div>
                )}
                {rsvp?.checkedInAt && (
                  <div className="space-y-2 rounded-lg border border-border/60 p-2.5">
                    <label
                      htmlFor={optId}
                      className="flex items-start gap-2 text-[11.5px] leading-snug"
                    >
                      <input
                        id={optId}
                        type="checkbox"
                        className="mt-0.5 h-4 w-4 shrink-0"
                        checked={rsvp.followUpOptIn}
                        onChange={(e) =>
                          apply(setFollowUpOptIn(state, event.id, person.id, e.target.checked))
                        }
                      />
                      <span>{person.name} agreed to be contacted after this event</span>
                    </label>
                    {isLead ? (
                      <p className="text-[11.5px] text-muted-foreground">
                        Example lead created from this attendance.
                      </p>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-9 text-[11.5px]"
                        disabled={!rsvp.followUpOptIn}
                        onClick={() => apply(convertToLead(state, event.id, person.id, now()))}
                      >
                        Create example lead
                      </Button>
                    )}
                    {!rsvp.followUpOptIn && !isLead && (
                      <p className="text-[11px] text-muted-foreground">
                        Tick the consent box first — no lead is made without it.
                      </p>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </Panel>

      <LeadList state={state} apply={apply} eventId={event.id} />
    </>
  );
}

function LeadList({
  state,
  apply,
  eventId,
}: {
  state: CommunityState;
  apply: (r: Result) => boolean;
  eventId?: string;
}) {
  const leads = state.leads.filter((l) => !eventId || l.eventId === eventId);
  return (
    <Panel
      title={eventId ? "Example leads from this event" : "Example leads"}
      hint="Synthetic only — these are never written to the real lead pipeline."
    >
      {leads.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border/60 p-4 text-center text-[12px] text-muted-foreground">
          No example leads yet. Check a guest in, record their consent, then create a lead.
        </p>
      ) : (
        <ul className="space-y-2" data-testid="ce-leads">
          {leads.map((lead) => {
            const event = state.events.find((e) => e.id === lead.eventId);
            return (
              <li
                key={lead.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl border border-border/60 p-3"
              >
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold truncate">
                    {personOf(lead.personId)?.name ?? "Unknown person"}
                  </p>
                  <p className="text-[11.5px] text-muted-foreground truncate">
                    From{" "}
                    {event ? (
                      <Link
                        to="/more/community-events"
                        search={{ event: event.id }}
                        className="underline underline-offset-2"
                      >
                        {event.title}
                      </Link>
                    ) : (
                      "an event that is no longer saved"
                    )}{" "}
                    · opted in to follow-up
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-9 text-[11.5px]"
                  aria-label={`Remove lead for ${personOf(lead.personId)?.name ?? "person"}`}
                  onClick={() => apply(removeLead(state, lead.id))}
                >
                  Remove
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
