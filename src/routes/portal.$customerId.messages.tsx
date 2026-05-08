import { createFileRoute } from "@tanstack/react-router";
import { useStore, store, uid, fmtDate, fmtTime } from "@/lib/store";
import { useEffect, useState } from "react";
import { Send } from "lucide-react";

export const Route = createFileRoute("/portal/$customerId/messages")({ component: PortalMessages });

function PortalMessages() {
  const { customerId } = Route.useParams();
  const messages = useStore((s) => s.messages.filter((m) => m.customerId === customerId).sort((a, b) => a.createdAt - b.createdAt));
  const [body, setBody] = useState("");

  useEffect(() => {
    const unread = messages.filter((m) => m.from === "trade" && !m.read).map((m) => m.id);
    if (unread.length) {
      store.set((s) => ({ ...s, messages: s.messages.map((m) => unread.includes(m.id) ? { ...m, read: true } : m) }));
    }
  }, [messages]);

  const send = () => {
    const t = body.trim();
    if (!t) return;
    store.set((s) => ({ ...s, messages: [...s.messages, { id: uid(), customerId, from: "customer", body: t, createdAt: Date.now() }] }));
    setBody("");
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Messages</h2>
        <p className="text-xs text-muted-foreground">Everything in one place — no SMS chaos.</p>
      </div>

      <div className="space-y-2 min-h-[40vh]">
        {messages.length === 0 && <p className="text-sm text-muted-foreground text-center py-8">No messages yet. Say hi 👋</p>}
        {messages.map((m) => (
          <div key={m.id} className={`flex ${m.from === "customer" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm shadow-card ${m.from === "customer" ? "gradient-primary text-primary-foreground rounded-br-md" : "bg-[var(--surface)] border border-border rounded-bl-md"}`}>
              <p className="whitespace-pre-wrap">{m.body}</p>
              <p className={`text-[10px] mt-1 ${m.from === "customer" ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
                {fmtDate(m.createdAt)} · {fmtTime(m.createdAt)}
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="sticky bottom-2 flex items-end gap-2 rounded-2xl bg-[var(--surface)] border border-border p-2 shadow-card">
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={1}
          placeholder="Type a message…"
          className="flex-1 resize-none bg-transparent px-2 py-2 text-sm outline-none"
        />
        <button onClick={send} disabled={!body.trim()} className="h-10 w-10 grid place-items-center rounded-xl gradient-primary text-primary-foreground disabled:opacity-40">
          <Send className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
