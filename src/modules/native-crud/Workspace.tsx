import { useChat } from "@ai-sdk/react";
import {
  forwardRef,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
} from "react";
import type { UIMessage } from "ai";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Plus, MessageSquare, ShieldCheck, LockKeyhole, ArrowUpRight } from "lucide-react";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
} from "@/components/ai-elements/prompt-input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/features/auth/AuthProvider";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { companionTransport } from "@/modules/companions/chat/transport";
import { getPersonaHistory, getWorkspaceThreads, getWorkspaceHistory } from "@/modules/companions/memory/memory.functions";
import { personas, type Persona } from "@/modules/companions/registry/personas";
import {
  canSendWorkspace,
  companionHistorySession,
  newWorkspaceSession,
  mergeSavedSessions,
  type WorkspaceSession,
} from "./workspace-state";
import { WORKSPACE_MODELS } from "./models";
import { haloBarrierReceipt } from "@/modules/halo/receipt";
import type { EvidenceReceipt } from "@/contracts/iris-artifact/v1";

export interface NativeWorkspaceProps extends HTMLAttributes<HTMLDivElement> {
  "aria-label"?: string;
}

/** Account changes unmount transcripts and stop their streams before another owner renders. */
export const NativeWorkspace = forwardRef<HTMLDivElement, NativeWorkspaceProps>(
  function NativeWorkspace(props, ref) {
    const { user, isStaff } = useAuth();
    return <NativeWorkspaceContent key={`${user?.id ?? "anonymous"}:${isStaff}`} ref={ref} {...props} />;
  },
);

/** Internal incubation UI; canonical companion storage owns history, not this projection. */
const NativeWorkspaceContent = forwardRef<HTMLDivElement, NativeWorkspaceProps>(
  function NativeWorkspace({ className, ...props }, ref) {
    const { user, isStaff, loading } = useAuth();
    const [sessions, setSessions] = useState<WorkspaceSession[]>([]);
    const [activeId, setActiveId] = useState("");
    const [selectedSlug, setSelectedSlug] = useState("socrates");
    const [modelId, setModelId] = useState("auto");
    const haloReceipt = useMemo(() => haloBarrierReceipt(), []);
    const selected = personas.find((persona) => persona.slug === selectedSlug) ?? personas[0]!;
    const listThreads = useServerFn(getWorkspaceThreads);
    const savedHistory = useQuery({
      queryKey: ["native-crud", "threads", user?.id],
      queryFn: () => listThreads(),
      enabled: Boolean(user && isStaff && !loading),
      refetchInterval: false,
      staleTime: 0,
    });
    const refreshHistory = useCallback(() => { void savedHistory.refetch(); }, [savedHistory.refetch]);
    useEffect(() => {
      if (savedHistory.data) {
        setSessions((previous) => mergeSavedSessions(previous, savedHistory.data.threads));
      }
    }, [savedHistory.data]);

    const startSession = useCallback((persona: Persona) => {
      const session = newWorkspaceSession(
        crypto.randomUUID(),
        persona.slug,
        `New session · ${persona.name}`,
      );
      setSessions((previous) => [session, ...previous]);
      setActiveId(session.id);
      setSelectedSlug(persona.slug);
    }, []);

    const initialized = useRef(false);
    useEffect(() => {
      if (initialized.current) return;
      initialized.current = true;
      startSession(personas[0]!);
    }, [startSession]);

    const updateMessages = useCallback((id: string, messages: UIMessage[]) => {
      setSessions((previous) =>
        previous.map((session) => (session.id === id ? { ...session, messages } : session)),
      );
    }, []);

    const openHistory = () => {
      const history = companionHistorySession(
        selected.slug,
        `Companion history · ${selected.name}`,
      );
      setSessions((previous) =>
        previous.some((session) => session.id === history.id) ? previous : [history, ...previous],
      );
      setActiveId(history.id);
    };

    return (
      <div
        ref={ref}
        className={cn("mx-auto max-w-7xl px-3 pb-24 pt-5 sm:px-6", className)}
        {...props}
      >
        <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-widest text-primary">
              Atlas / Iris Attractor Current
            </p>
            <h1 className="text-3xl font-semibold tracking-tight">Native CRUD</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              A conversational workspace. Think with an agent; keep authority with the operator.
            </p>
          </div>
          <span className="flex items-center gap-2 rounded-full border border-border bg-muted px-3 py-2 text-xs">
            <ShieldCheck className="size-4 text-primary" /> Internal incubation · no execution
            authority
          </span>
        </header>

        <div className="grid min-w-0 overflow-hidden rounded-2xl border border-border bg-card shadow-sm md:grid-cols-[16rem_minmax(0,1fr)] xl:grid-cols-[16rem_minmax(0,1fr)_18rem]">
          <aside
            aria-label="Session sidebar"
            className="flex min-w-0 flex-col gap-5 border-b border-border bg-muted/30 p-4 md:border-b-0 md:border-r"
          >
            <Button
              onClick={() => startSession(selected)}
              disabled={loading || !user || !isStaff}
              className="w-full"
            >
              <Plus className="size-4" /> New session
            </Button>
            <div>
              <p className="mb-3 text-xs font-medium uppercase tracking-widest text-muted-foreground">
                Conversations
              </p>
              <nav
                aria-label="Workspace sessions"
                className="max-h-48 space-y-1 overflow-y-auto md:max-h-96"
              >
                {sessions.map((session) => (
                  <Button
                    key={session.id}
                    variant={activeId === session.id ? "secondary" : "ghost"}
                    className="h-auto w-full justify-start whitespace-normal py-3 text-left"
                    aria-current={activeId === session.id ? "page" : undefined}
                    onClick={() => {
                      setActiveId(session.id);
                      setSelectedSlug(session.personaSlug);
                    }}
                  >
                    <MessageSquare className="size-4 shrink-0" />
                    <span className="min-w-0 truncate">{session.title}</span>
                  </Button>
                ))}
              </nav>
              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                Your latest 100 saved workspace conversations. New sessions remain drafts until
                an exchange completes through companion storage.
              </p>
              {savedHistory.isFetching && <p role="status" className="mt-2 text-xs text-muted-foreground">Loading saved conversations…</p>}
              {savedHistory.isError && <p role="alert" className="mt-2 text-xs text-destructive">Saved conversations could not be loaded. Retry to restore your history.</p>}
              {savedHistory.isSuccess && savedHistory.data.threads.length === 0 && <p className="mt-2 text-xs text-muted-foreground">No saved workspace conversations yet.</p>}
              <Button variant="ghost" size="sm" onClick={refreshHistory} disabled={loading || !user || !isStaff || savedHistory.isFetching}>Refresh saved conversations</Button>
            </div>
            <Button
              variant="outline"
              onClick={openHistory}
              disabled={loading || !user || !isStaff}
              className="w-full whitespace-normal"
            >
              Open companion history <ArrowUpRight className="size-4 shrink-0" />
            </Button>
            <div className="space-y-2 border-t border-border pt-4">
              <p className="text-xs font-medium text-muted-foreground">Not connected</p>
              <div className="flex flex-wrap gap-1">
                {["Rename", "Delete", "Archive", "Branch", "Artifacts", "Tasks", "Tools"].map(
                  (name) => (
                    <Button
                      key={name}
                      variant="ghost"
                      size="sm"
                      disabled
                      title={`${name} is not connected`}
                    >
                      {name}
                    </Button>
                  ),
                )}
              </div>
              <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
                <LockKeyhole className="mt-0.5 size-4 shrink-0" /> No resource mutation, delegated
                permissions or autonomous execution.
              </p>
            </div>
          </aside>

          <section aria-label="Conversation workspace" className="flex min-w-0 flex-col">
            <div className="grid gap-4 border-b border-border p-4 sm:grid-cols-2">
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="workspace-agent">Companion agent</Label>
                <select
                  id="workspace-agent"
                  value={selectedSlug}
                  onChange={(event) => {
                    const persona = personas.find(
                      (candidate) => candidate.slug === event.target.value,
                    );
                    if (persona) startSession(persona);
                  }}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {personas.map((persona) => (
                    <option key={persona.slug} value={persona.slug}>
                      {persona.name} · {persona.domain}
                    </option>
                  ))}
                  <option disabled>Partner / software execution agents — not connected</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="workspace-provider">Model / provider</Label>
                <select
                  id="workspace-provider"
                  value={modelId}
                  onChange={(event) => setModelId(event.target.value)}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {WORKSPACE_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>{m.label}</option>
                  ))}
                </select>
                <p className="text-xs text-muted-foreground">
                  An explicit choice never falls back to another provider.
                </p>
              </div>
            </div>
            {sessions.map((session) => {
              const persona = personas.find((candidate) => candidate.slug === session.personaSlug);
              return persona && session.id === activeId ? (
                <div key={session.id} hidden={session.id !== activeId} className="min-w-0">
                  <WorkspaceConversation
                    session={session}
                    persona={persona}
                    active={session.id === activeId}
                    onMessages={updateMessages}
                    onSaved={refreshHistory}
                    modelId={modelId}
                  />
                </div>
              ) : null;
            })}
            {sessions.length === 0 && (
              <p role="status" className="p-6 text-muted-foreground">
                Opening workspace…
              </p>
            )}
          </section>
          <aside
            aria-label="Entity inspector"
            className="flex min-w-0 flex-col gap-4 border-t border-border bg-muted/30 p-4 xl:border-l xl:border-t-0"
          >
            <h2 className="text-sm font-semibold">Entity inspector</h2>
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs">
              <dt className="text-muted-foreground">Agent</dt><dd className="truncate">{selected.name}</dd>
              <dt className="text-muted-foreground">Surface</dt><dd>Incubation · internal only</dd>
              <dt className="text-muted-foreground">Authority</dt><dd>None</dd>
              <dt className="text-muted-foreground">Federation</dt><dd>Unknown</dd>
            </dl>
            <ReceiptCard receipt={haloReceipt} />
            <div className="rounded-lg border border-border bg-card p-3 text-xs">
              <p className="font-medium">Action proposals</p>
              <p className="mt-1 text-muted-foreground">No approval queue is connected yet.</p>
              <Button size="sm" variant="outline" disabled className="mt-2">Request approval</Button>
            </div>
          </aside>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Editor preview only · canonical Atlas reconciliation and release/security gates remain in
          place.
        </p>
      </div>
    );
  },
);

interface WorkspaceConversationProps {
  session: WorkspaceSession;
  persona: Persona;
  active: boolean;
  onMessages: (id: string, messages: UIMessage[]) => void;
  onSaved: () => void;
  modelId: string;
}

function WorkspaceConversation({
  session,
  persona,
  active,
  onMessages,
  onSaved,
  modelId,
}: WorkspaceConversationProps) {
  const { user, isStaff, loading: authLoading } = useAuth();
  const [input, setInput] = useState("");
  const [historyState, setHistoryState] = useState<"loading" | "ready" | "error">(
    session.context === null || session.storedThreadId ? "loading" : "ready",
  );
  const textarea = useRef<HTMLTextAreaElement>(null);
  const loadHistory = useServerFn(getPersonaHistory);
  const loadSavedHistory = useServerFn(getWorkspaceHistory);
  const [historyAttempt, setHistoryAttempt] = useState(0);
  const transport = useMemo(
    () =>
      companionTransport({
        personaSlug: persona.slug,
        context: session.context,
        workspace: "native-crud",
        modelId,
        getToken: async () => (await supabase.auth.getSession()).data.session?.access_token,
      }),
    [persona.slug, session.context, modelId],
  );
  const { messages, setMessages, sendMessage, status, error, stop } = useChat({
    id: session.id,
    transport,
    messages: session.messages,
    onFinish: onSaved,
  });

  useEffect(() => {
    onMessages(session.id, messages);
  }, [session.id, messages, onMessages]);
  useEffect(() => {
    if ((!session.storedThreadId && session.context !== null) || authLoading || !user || !isStaff) return;
    let cancelled = false;
    setHistoryState("loading");
    const history = session.storedThreadId
      ? loadSavedHistory({ data: { threadId: session.storedThreadId } })
      : loadHistory({ data: { personaSlug: persona.slug, context: null } });
    void history.then((result) => ({
          messages: result.messages.map((message): UIMessage => ({
            id: message.id, role: message.role, parts: [{ type: "text", text: message.text }],
          })),
        }))
      .then((result) => {
        if (cancelled) return;
        setMessages(result.messages);
        setHistoryState("ready");
      })
      .catch(() => {
        if (!cancelled) setHistoryState("error");
      });
    return () => {
      cancelled = true;
    };
  }, [authLoading, user, isStaff, persona.slug, session.context, session.storedThreadId, loadHistory, loadSavedHistory, setMessages, historyAttempt]);
  useEffect(() => () => { void stop(); }, [stop]);
  useEffect(() => {
    if (active && status !== "streaming" && status !== "submitted") textarea.current?.focus();
  }, [active, status, historyState]);

  const busy = status === "submitted" || status === "streaming";
  const canSend = canSendWorkspace({
    signedIn: Boolean(user),
    staff: isStaff,
    loadingHistory: historyState !== "ready" || authLoading,
    status,
    text: input,
  });
  return (
    <div className="flex h-[38rem] min-w-0 flex-col sm:h-[42rem]">
      <Conversation aria-label="Conversation transcript" className="min-h-0">
        <ConversationContent className="gap-6 p-5 sm:p-8">
          <div className="mb-4 flex items-start gap-4">
            <img
              src={persona.portrait}
              alt={`Portrait of ${persona.name}`}
              width={48}
              height={60}
              className="w-12 shrink-0 rounded-lg border border-border object-cover"
            />
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-widest text-primary">
                {persona.name} / {persona.epithet}
              </p>
              <h2 className="mt-2 text-xl font-medium">What are we working on?</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {persona.opening}
              </p>
            </div>
          </div>
          {historyState === "loading" && (
            <p role="status" className="text-sm text-muted-foreground">
              Loading your companion history…
            </p>
          )}
          {historyState === "error" && (
            <p role="alert" className="text-sm text-destructive">
              History could not be loaded. Sending is disabled to avoid overwriting an unknown
              conversation.
              <Button variant="outline" size="sm" onClick={() => setHistoryAttempt((attempt) => attempt + 1)}>Retry conversation history</Button>
            </p>
          )}
          {historyState === "ready" && messages.length === 0 && (
            <p className="text-sm text-muted-foreground">
              No messages in this conversation yet. This agent advises; it does not execute changes.
            </p>
          )}
          {messages.map((message) => (
            <Message key={message.id} from={message.role}>
              <MessageContent
                className={
                  message.role === "user"
                    ? "group-[.is-user]:bg-primary group-[.is-user]:text-primary-foreground"
                    : "bg-transparent text-foreground"
                }
              >
                {message.parts.map((part, index) =>
                  part.type === "text" ? (
                    <MessageResponse key={index}>{part.text}</MessageResponse>
                  ) : null,
                )}
              </MessageContent>
            </Message>
          ))}
          {status === "submitted" && (
            <p role="status" className="animate-pulse text-sm text-muted-foreground">
              {persona.name} is considering your message…
            </p>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              The conversation could not continue. Check your sign-in or the existing provider
              configuration; no alternate provider was requested.
            </p>
          )}
        </ConversationContent>
        <ConversationScrollButton aria-label="Scroll to latest message" />
      </Conversation>
      <div className="border-t border-border bg-muted/20 p-4 sm:p-5">
        <PromptInput
          maxFiles={0}
          onSubmit={async () => {
            if (!canSend) return;
            const text = input.trim();
            setInput("");
            await sendMessage({ text });
          }}
          aria-label="Message composer"
        >
          <PromptInputTextarea
            ref={textarea}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            aria-label={`Message ${persona.name}`}
            placeholder={`Ask ${persona.name} about your next step…`}
            disabled={!user || !isStaff || authLoading || historyState !== "ready"}
            className="min-h-24 text-sm"
          />
          <PromptInputFooter>
            <span className="text-xs text-muted-foreground">
              {busy
                ? "Streaming · authenticated companion transport"
                : "Enter to send · Shift+Enter for a new line"}
            </span>
            <PromptInputSubmit
              status={status}
              onStop={stop}
              disabled={!busy && !canSend}
              aria-label={busy ? "Stop response" : "Send message"}
              className="size-10 shrink-0"
            />
          </PromptInputFooter>
        </PromptInput>
        <p className="mt-2 text-xs text-muted-foreground">
          Completed exchanges use your owner-scoped companion history. Reload and reopen a saved
          conversation to continue (latest 200 messages); interrupted or failed responses may not be saved.
        </p>
      </div>
    </div>
  );
}

function ReceiptCard({ receipt }: { receipt: EvidenceReceipt }) {
  return (
    <section aria-label={receipt.title} className="rounded-lg border border-border bg-card p-3 text-xs">
      <p className="font-medium">{receipt.title}</p>
      <p className="text-muted-foreground">{receipt.source} · {receipt.status}</p>
      <dl className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] gap-1">
        {receipt.facts.map((f) => (
          <div key={f.label} className="contents"><dt>{f.label}</dt><dd className="font-mono">{f.value}</dd></div>
        ))}
      </dl>
    </section>
  );
}
