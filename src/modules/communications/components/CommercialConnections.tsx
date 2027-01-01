import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  checkCommercialTransport,
  listCommercialCampaigns,
  listCommercialOutlook,
  openCommercialOutlook,
} from "../lib/commercial.functions";

const action = "rounded-lg border border-border px-3 py-2 text-sm font-medium disabled:opacity-50";

export function CommercialConnections() {
  const list = useServerFn(listCommercialCampaigns);
  const check = useServerFn(checkCommercialTransport);
  const inbox = useServerFn(listCommercialOutlook);
  const open = useServerFn(openCommercialOutlook);
  const [provider, setProvider] = useState<"explee" | "brevo">("explee");
  const [campaigns, setCampaigns] = useState<Awaited<ReturnType<typeof list>> | null>(null);
  const [mail, setMail] = useState<Awaited<ReturnType<typeof inbox>> | null>(null);
  const [message, setMessage] = useState<Awaited<ReturnType<typeof open>> | null>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(operation: () => Promise<void>) {
    setBusy(true);
    setStatus("");
    try {
      await operation();
    } catch {
      setStatus("Access refused or connection unavailable.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="surface rounded-2xl border border-border p-4 space-y-4 shadow-card">
      <h2 className="font-semibold">Commercial connections</h2>
      <div className="space-y-2">
        <label className="block text-sm" htmlFor="commercial-campaign-provider">
          Campaign provider
        </label>
        <select
          id="commercial-campaign-provider"
          value={provider}
          disabled={busy}
          onChange={(event) => {
            setProvider(event.target.value === "brevo" ? "brevo" : "explee");
            setCampaigns(null);
          }}
          className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
        >
          <option value="explee">Explee</option>
          <option value="brevo">Brevo</option>
        </select>
        <button
          className={action}
          disabled={busy}
          onClick={() =>
            void run(async () => {
              setCampaigns(null);
              setCampaigns(await list({ data: { provider } }));
            })
          }
        >
          Load campaigns
        </button>
        {campaigns?.ok ? (
          <div className="space-y-2">
            {campaigns.campaigns.length ? (
              campaigns.campaigns.map((campaign) => (
                <div key={campaign.id} className="rounded-lg border border-border p-2 text-sm">
                  <div className="font-medium break-words">{campaign.name}</div>
                  <div className="text-muted-foreground">
                    {campaign.status}
                    {campaign.dailyLimitUsd !== null
                      ? " · US$" + campaign.dailyLimitUsd + "/day"
                      : ""}
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm">No campaigns returned.</p>
            )}
          </div>
        ) : campaigns ? (
          <p className="text-sm" role="status">
            Unavailable: {campaigns.block.replaceAll("_", " ")}
          </p>
        ) : null}
        <p className="text-xs text-muted-foreground">
          Read-only. Campaign start and sending are not commissioned.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {(["apollo", "telnyx"] as const).map((item) => (
          <button
            key={item}
            className={action}
            disabled={busy}
            onClick={() =>
              void run(async () => {
                const result = await check({ data: { provider: item } });
                setStatus(
                  result.ok
                    ? item + ": account request succeeded; sending is not verified."
                    : item + ": " + result.block.replaceAll("_", " "),
                );
              })
            }
          >
            Check {item === "apollo" ? "Apollo" : "Telnyx"}
          </button>
        ))}
      </div>
      <div className="space-y-2">
        <h3 className="text-sm font-semibold">Outlook mailbox</h3>
        <div className="flex flex-wrap gap-2">
          <a
            className={action}
            href="https://outlook.office.com/mail/"
            target="_blank"
            rel="noreferrer"
          >
            Open Outlook on web
          </a>
          <button
            className={action}
            disabled={busy}
            onClick={() =>
              void run(async () => {
                setMail(null);
                setMessage(null);
                setMail(await inbox());
              })
            }
          >
            Open Outlook inbox in Atlas
          </button>
        </div>
        {mail?.ok ? (
          <div className="space-y-2 max-h-80 overflow-auto">
            <button
              className={action}
              disabled={busy}
              onClick={() => {
                setMail(null);
                setMessage(null);
              }}
            >
              Close inbox
            </button>
            {mail.messages.length === 0 ? <p className="text-sm">Inbox is empty.</p> : null}
            {mail.messages.map((row) => (
              <button
                className="block text-left w-full rounded-lg border border-border p-2 text-sm"
                key={row.id}
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    setMessage(null);
                    setMessage(await open({ data: { messageId: row.id } }));
                  })
                }
              >
                <span className={row.isRead ? "" : "font-semibold"}>
                  {row.subject || "(No subject)"}
                </span>
                <span className="block text-xs text-muted-foreground break-words">
                  {row.sender} · {row.receivedAt}
                </span>
              </button>
            ))}
          </div>
        ) : mail ? (
          <p className="text-sm" role="status">
            Unavailable: {mail.block.replaceAll("_", " ")}
          </p>
        ) : null}
        {message?.ok ? (
          <div className="rounded-lg border border-border p-3 space-y-2">
            <button className={action} onClick={() => setMessage(null)}>
              Close message
            </button>
            <h4 className="font-medium break-words">{message.message.subject}</h4>
            <p className="text-xs break-words">
              {message.message.sender} · {message.message.receivedAt}
            </p>
            <pre className="whitespace-pre-wrap break-words font-sans text-sm max-h-96 overflow-auto">
              {message.message.body}
            </pre>
          </div>
        ) : message ? (
          <p className="text-sm" role="status">
            Unavailable: {message.block.replaceAll("_", " ")}
          </p>
        ) : null}
      </div>
      {busy ? (
        <p role="status" className="text-sm">
          Checking connection…
        </p>
      ) : null}
      {status ? (
        <p role="status" className="text-sm">
          {status}
        </p>
      ) : null}
    </section>
  );
}
