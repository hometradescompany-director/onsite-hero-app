import { useChat } from "@ai-sdk/react";
import type { UIMessage } from "ai";
import { companionTransport } from "@/modules/companions/chat/transport";
import { useEffect, useMemo, useRef, useState } from "react";

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/features/auth/AuthProvider";
import { supabase } from "@/integrations/supabase/client";
import { getGalleryMemory, getPersonaHistory } from "@/modules/companions/memory/memory.functions";
import { describeChatFailure } from "@/modules/companions/chat/failure";
import type { CompanionContext } from "@/modules/companions/integration";
import type { Persona } from "@/modules/companions/registry/personas";

function messageText(message: UIMessage) {
  return message.parts
    .map((part) => (part.type === "text" ? part.text : ""))
    .join("")
    .trim();
}

export function PersonaChat({
  persona,
  context = null,
  onClose,
}: {
  persona: Persona | null;
  context?: CompanionContext;
  onClose: () => void;
}) {
  return (
    <Dialog open={Boolean(persona)} onOpenChange={(open) => (!open ? onClose() : undefined)}>
      <DialogContent className="max-w-3xl gap-0 border-border/60 p-0 sm:max-w-3xl">
        {persona ? (
          <PersonaConversation key={persona.slug} persona={persona} context={context} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function PersonaConversation({
  persona,
  context,
}: {
  persona: Persona;
  context: CompanionContext;
}) {
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const { user, loading: authLoading } = useAuth();
  const [facts, setFacts] = useState<{ category: string; fact: string }[]>([]);
  const [historyFailed, setHistoryFailed] = useState(false);

  const contextKey = context ? `${context.kind}:${context.id}` : "";

  const transport = useMemo(
    () =>
      companionTransport({
        personaSlug: persona.slug,
        context,
        getToken: async () => {
          const { data } = await supabase.auth.getSession();
          return data.session?.access_token;
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [persona.slug, contextKey],
  );

  const { messages, setMessages, sendMessage, status, error } = useChat({
    id: `${persona.slug}${contextKey ? `-${contextKey}` : ""}`,
    transport,
  });

  // Resume the stored conversation with this companion, and read the record.
  useEffect(() => {
    if (authLoading || !user) return;
    let cancelled = false;

    void getPersonaHistory({ data: { personaSlug: persona.slug, context } })
      .then((result) => {
        if (cancelled || result.messages.length === 0) return;
        setMessages(
          result.messages.map((message) => ({
            id: message.id,
            role: message.role,
            parts: [{ type: "text" as const, text: message.text }],
          })),
        );
      })
      .catch(() => {
        if (!cancelled) setHistoryFailed(true);
      });

    void getGalleryMemory()
      .then((memory) => {
        if (!cancelled) setFacts(memory.facts);
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user, persona.slug, contextKey, setMessages]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, status]);

  const isBusy = status === "submitted" || status === "streaming";
  const failure = error ? describeChatFailure(error.message) : null;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const text = input.trim();
    if (!text || isBusy || !user) return;
    setInput("");
    void sendMessage({ text });
  };

  return (
    <div className="flex h-[80vh] flex-col">
      <header className="flex items-center gap-4 border-b border-border/60 px-5 py-4">
        {persona.portrait ? (
          <span className="block w-14 shrink-0 overflow-hidden rounded-xl border border-border/60">
            <img
              src={persona.portrait}
              alt={`Portrait of ${persona.name}`}
              width={640}
              height={800}
              className="block aspect-[4/5] w-full object-cover"
            />
          </span>
        ) : null}
        <div>
          <DialogTitle className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">
            {persona.name}
          </DialogTitle>
          <p className="text-[12px] italic text-muted-foreground">
            {persona.epithet} — {persona.domain}
          </p>
          {context ? (
            <p className="text-[11px] text-muted-foreground">
              Consulting on {context.kind} · {context.id}
            </p>
          ) : null}
        </div>
      </header>

      {!authLoading && !user ? (
        <p role="status" className="border-b border-border/60 bg-muted/30 px-5 py-2 text-[12px] text-muted-foreground">
          You are not signed in, so messages cannot be sent.{" "}
          <a href="/login" className="text-primary underline underline-offset-4">
            Sign in
          </a>{" "}
          to talk to {persona.name}.
        </p>
      ) : null}

      {historyFailed ? (
        <p role="alert" className="border-b border-border/60 px-5 py-2 text-[12px] text-destructive">
          Earlier messages could not be loaded. They may still be saved; what you see below is not the whole
          conversation.
        </p>
      ) : null}

      {user && persona.slug === "mnemosyne" && facts.length > 0 ? (
        <details className="border-b border-border/60 px-5 py-3">
          <summary className="cursor-pointer text-[10px] uppercase tracking-[0.24em] text-primary">
            What the hall remembers ({facts.length})
          </summary>
          <ul className="mt-3 space-y-1.5">
            {facts.map((fact, index) => (
              <li key={`${fact.fact}-${index}`} className="text-[12px] text-muted-foreground">
                <span className="text-[10px] uppercase tracking-[0.2em] text-primary/70">
                  {fact.category}
                </span>{" "}
                {fact.fact}
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-5 py-6">
        <div className="text-[14px] leading-relaxed">
          <p className="italic text-muted-foreground">{persona.hail}</p>
          <p className="mt-2">{persona.opening}</p>
        </div>

        {messages.map((message) => {
          const text = messageText(message);
          if (!text) return null;
          const mine = message.role === "user";
          return (
            <div key={message.id} className={mine ? "flex justify-end" : ""}>
              <div
                className={
                  mine
                    ? "max-w-[85%] rounded-2xl gradient-primary px-3.5 py-2 text-[14px] text-primary-foreground"
                    : "max-w-[92%] text-[14px] leading-relaxed"
                }
              >
                <p className="whitespace-pre-wrap">{text}</p>
              </div>
            </div>
          );
        })}

        {status === "submitted" ? (
          <p className="text-[13px] italic text-muted-foreground">{persona.name} considers this…</p>
        ) : null}

        {failure ? (
          <div role="alert" className="rounded-xl border border-destructive/50 px-3 py-2 text-[13px]">
            <p className="font-semibold text-destructive">{failure.title}</p>
            <p className="text-muted-foreground">{failure.detail}</p>
          </div>
        ) : null}
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex items-end gap-2 border-t border-border/60 px-5 py-4"
      >
        <textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              handleSubmit(event);
            }
          }}
          rows={2}
          placeholder={`Speak to ${persona.name}…`}
          aria-label={`Message to ${persona.name}`}
          disabled={!authLoading && !user}
          className="flex-1 resize-none rounded-xl border border-border/60 bg-background px-3 py-2 text-[14px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <button
          type="submit"
          disabled={!input.trim() || isBusy || !user}
          className="h-10 rounded-xl gradient-primary px-4 text-[13px] font-semibold text-primary-foreground shadow-glow disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </div>
  );
}
