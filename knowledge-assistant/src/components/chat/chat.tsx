"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { ArrowUp, Calculator, Code2, Gauge, Headset, KeyRound, Loader2, Lock, Plus, RefreshCw, TicketPlus, Webhook } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useAppState } from "@/components/app-state";
import { LogoMark } from "@/components/shell/logo";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { runAgent, type AgentStatus } from "@/lib/agent";
import { LIMITS } from "@/lib/chat-protocol";
import { db, getSetting, setSetting } from "@/lib/db";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";
import type { ChatMessage, Role, ToolCallView } from "@/lib/types";
import { AssistantMessage, UserMessage } from "./message";

const MIN_INTERVAL_MS = 4_000;
const DEBOUNCE_MS = 400;
const MAX_SESSION_MESSAGES = 30;

const SUGGESTIONS: Record<Role, { icon: typeof KeyRound; text: string }[]> = {
  customer: [
    { icon: RefreshCw, text: "Can I get a refund if I cancel my annual plan after two weeks?" },
    { icon: Calculator, text: "I paid $1,200 for an annual plan and want to cancel after 20 days. How much will I get back?" },
    { icon: TicketPlus, text: "My CSV import of 4,000 rows keeps timing out. Please open a ticket." },
    { icon: Webhook, text: "How do I check that a webhook request really came from you?" },
  ],
  agent: [
    { icon: KeyRound, text: "Up to what amount can I approve a refund exception without a manager?" },
    { icon: Calculator, text: "A customer paid $1,200 for an annual plan and cancels after 20 days. What is the refund?" },
    { icon: Gauge, text: "Are there known issues with large CSV imports? What is the workaround?" },
    { icon: Headset, text: "A Business customer had a 6-hour outage. What goodwill credit can I offer?" },
  ],
};

interface Streaming {
  question: string;
  text: string;
  toolCalls: ToolCallView[];
  status: AgentStatus | null;
}

const newId = () => crypto.randomUUID();

function EmptyState({ role, onPick, disabled }: { role: Role; onPick: (q: string) => void; disabled: boolean }) {
  return (
    <div className="bg-hero-glow flex min-h-full flex-col items-center justify-center px-4 py-10 text-center md:px-8">
      <LogoMark className="size-11 shadow-sm" />
      <h1 className="mt-5 text-2xl font-semibold tracking-tight md:text-3xl">Ask Orbitask support</h1>
      <p className="mt-2 max-w-md text-sm text-muted-foreground md:text-[15px]">
        Answers come from the help center with citations. The assistant can open tickets, hand over to a human and run
        calculations. Every step shows up in the trace.
      </p>
      {role === "agent" && (
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-warning/40 bg-warning/10 px-3 py-1 text-xs text-[oklch(0.5_0.12_60)]">
          <Lock className="size-3" /> Support agent view: internal documents are searchable
        </p>
      )}
      <div className="mt-8 grid w-full max-w-2xl gap-2.5 sm:grid-cols-2">
        {SUGGESTIONS[role].map(({ icon: Icon, text }) => (
          <button
            key={text}
            type="button"
            disabled={disabled}
            onClick={() => onPick(text)}
            className="group flex items-start gap-3 rounded-xl border bg-card/90 p-3.5 text-left text-sm shadow-xs transition-all hover:-translate-y-px hover:border-primary/30 hover:shadow-sm disabled:opacity-60"
          >
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <Icon className="size-3.5" />
            </span>
            <span className="text-foreground/85 group-hover:text-foreground">{text}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function Chat() {
  const { role, toggles, setToggle, appConfig, setActiveTraceId, capacityUntil, setCapacityUntil, modelsReady } = useAppState();
  const messages = useLiveQuery(() => db.messages.orderBy("createdAt").toArray(), []);
  const traces = useLiveQuery(async () => {
    const ids = (messages ?? []).map((m) => m.traceId).filter((id): id is string => !!id);
    const rows = await db.traces.bulkGet(ids);
    return new Map(rows.filter((t) => !!t).map((t) => [t.id, t]));
  }, [messages]);
  const escalation = useLiveQuery(() => getSetting<{ reason: string; at: number } | null>("escalation", null), []);

  const [draft, setDraft] = useState("");
  const [streaming, setStreaming] = useState<Streaming | null>(null);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const lastSendRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const now = useNow(!!streaming?.status, Math.max(cooldownUntil, capacityUntil));
  const coolingDown = cooldownUntil > now;
  const atCapacity = capacityUntil > now;
  const userCount = messages?.filter((m) => m.role === "user").length ?? 0;
  const busy = !!streaming;

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: streaming ? "auto" : "smooth" });
  }, [messages?.length, streaming]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const send = useCallback(
    async (raw: string) => {
      const question = raw.trim().slice(0, LIMITS.userMessageChars);
      const t = Date.now();
      if (!question || busy || t - lastSendRef.current < DEBOUNCE_MS) return;
      if (cooldownUntil > t || capacityUntil > t) return;
      if (userCount >= MAX_SESSION_MESSAGES) {
        setNotice(`This demo session is limited to ${MAX_SESSION_MESSAGES} messages. Start a new chat to continue.`);
        return;
      }
      lastSendRef.current = t;
      setNotice(null);
      setDraft("");

      const history = messages ?? [];
      await db.messages.add({ id: newId(), role: "user", content: question, citations: [], toolCalls: [], status: "done", createdAt: t });
      setStreaming({ question, text: "", toolCalls: [], status: { kind: "thinking" } });
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const result = await runAgent({
          question,
          history,
          role,
          codeExecution: toggles.codeExecution && !!appConfig?.codeExecution,
          signal: controller.signal,
          callbacks: {
            onText: (text) => setStreaming((s) => s && { ...s, text }),
            onStatus: (status) => setStreaming((s) => s && { ...s, status }),
            onToolCalls: (toolCalls) => setStreaming((s) => s && { ...s, toolCalls }),
          },
        });

        if (result.error?.code === "capacity") setCapacityUntil(Date.now() + (result.error.retryAfterSec ?? 60) * 1000);
        if (result.error?.code === "too_many_requests") setCooldownUntil(Date.now() + (result.error.retryAfterSec ?? 30) * 1000);

        const softError = result.error && (result.error.code === "capacity" || result.error.code === "too_many_requests");
        await db.traces.put(result.trace);
        const firstSearch = result.toolCalls.find((c) => c.name === "search_knowledge_base");
        const message: ChatMessage = {
          id: newId(),
          role: "assistant",
          content: result.answer,
          citations: result.citations,
          toolCalls: result.toolCalls,
          traceId: result.trace.id,
          searchQuery: firstSearch ? String(firstSearch.args.query ?? "") : question,
          status: result.error && !result.answer ? "error" : "done",
          error: softError
            ? "The demo is busy right now. Please try again in a minute."
            : result.error?.message,
          createdAt: Date.now(),
        };
        await db.messages.add(message);
        setActiveTraceId(result.trace.id);
      } catch (error) {
        if (!controller.signal.aborted) {
          await db.messages.add({
            id: newId(),
            role: "assistant",
            content: "",
            citations: [],
            toolCalls: [],
            status: "error",
            error: error instanceof Error && error.message ? "Something went wrong. Please try again." : "Unknown error.",
            createdAt: Date.now(),
          });
        }
      } finally {
        setStreaming(null);
        setCooldownUntil((c) => Math.max(c, t + MIN_INTERVAL_MS));
        abortRef.current = null;
        textareaRef.current?.focus();
      }
    },
    [busy, cooldownUntil, capacityUntil, userCount, messages, role, toggles.codeExecution, appConfig, setCapacityUntil, setActiveTraceId],
  );

  const newChat = async () => {
    abortRef.current?.abort();
    await db.transaction("rw", db.messages, db.traces, db.settings, async () => {
      await db.messages.clear();
      await db.traces.clear();
      await setSetting("escalation", null);
    });
    setActiveTraceId(null);
    setNotice(null);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void send(draft);
    }
  };

  const sendDisabled = !draft.trim() || busy || coolingDown || atCapacity;
  const empty = messages !== undefined && messages.length === 0 && !streaming;

  return (
    <div className="flex h-full flex-col">
      {atCapacity && (
        <div className="flex items-center justify-center gap-2 border-b border-warning/30 bg-warning/10 px-4 py-2 text-sm text-[oklch(0.45_0.1_60)]" role="status">
          <Gauge className="size-4" />
          Demo is at capacity, try again in a minute.
          <span className="font-mono text-xs tabular-nums">{Math.ceil((capacityUntil - now) / 1000)}s</span>
        </div>
      )}
      {escalation && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b bg-accent/70 px-4 py-2 text-sm md:px-8" role="status">
          <span className="inline-flex items-center gap-2 font-medium text-accent-foreground">
            <Headset className="size-4" /> Handed over to a human agent
          </span>
          <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{escalation.reason}</span>
          <Button variant="ghost" size="xs" onClick={() => void setSetting("escalation", null)}>
            Continue with AI
          </Button>
        </div>
      )}

      <div ref={scrollRef} className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
        {empty ? (
          <EmptyState role={role} onPick={(q) => void send(q)} disabled={busy || coolingDown || atCapacity} />
        ) : (
          <div className="mx-auto max-w-3xl space-y-7 px-4 py-6 md:px-8 md:py-8">
            {messages?.map((m) =>
              m.role === "user" ? (
                <UserMessage key={m.id} message={m} />
              ) : (
                <AssistantMessage key={m.id} message={m} trace={m.traceId ? traces?.get(m.traceId) : undefined} searchQuery={m.searchQuery} />
              ),
            )}
            {streaming && (
              <AssistantMessage
                message={{ content: streaming.text, citations: [], toolCalls: streaming.toolCalls, status: "streaming" }}
                status={streaming.status}
                now={now}
              />
            )}
          </div>
        )}
      </div>

      <div className="shrink-0 border-t bg-card/70 px-4 pt-3 pb-3 md:px-8">
        <div className="mx-auto max-w-3xl">
          {notice && <p className="mb-2 text-xs text-muted-foreground">{notice}</p>}
          <div className="rounded-2xl border bg-card shadow-sm transition-shadow focus-within:border-primary/40 focus-within:ring-3 focus-within:ring-primary/10">
            <textarea
              ref={textareaRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value.slice(0, LIMITS.userMessageChars))}
              onKeyDown={onKeyDown}
              rows={1}
              placeholder={role === "agent" ? "Ask as a support agent…" : "Ask a question about Orbitask…"}
              aria-label="Message"
              className="field-sizing-content max-h-40 min-h-12 w-full resize-none bg-transparent px-4 pt-3 text-[15px] outline-none placeholder:text-muted-foreground"
            />
            <div className="flex items-center gap-2 px-3 pb-2.5">
              {appConfig?.codeExecution && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1 text-xs text-muted-foreground hover:bg-muted">
                      <Switch
                        checked={toggles.codeExecution}
                        onCheckedChange={(v) => setToggle("codeExecution", v)}
                        className="scale-90"
                        aria-label="Code execution"
                      />
                      <Code2 className="size-3.5" />
                      <span className="hidden sm:inline">Code execution</span>
                    </label>
                  </TooltipTrigger>
                  <TooltipContent className="max-w-60">
                    Lets the model run Python in Adaption&apos;s sandbox (no network) for calculations.
                  </TooltipContent>
                </Tooltip>
              )}
              <Button variant="ghost" size="xs" className="text-muted-foreground" onClick={newChat} disabled={busy || empty}>
                <Plus /> New chat
              </Button>
              <div className="ml-auto flex items-center gap-2">
                {draft.length > LIMITS.userMessageChars * 0.8 && (
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {draft.length}/{LIMITS.userMessageChars}
                  </span>
                )}
                {coolingDown && !busy && (
                  <span className="text-xs text-muted-foreground tabular-nums" role="status">
                    Cooling down · {Math.ceil((cooldownUntil - now) / 1000)}s
                  </span>
                )}
                <Button
                  size="icon"
                  className={cn("rounded-xl", sendDisabled && "bg-muted-foreground/30")}
                  disabled={sendDisabled}
                  onClick={() => void send(draft)}
                  aria-label="Send message"
                >
                  {busy ? <Loader2 className="animate-spin" /> : <ArrowUp />}
                </Button>
              </div>
            </div>
          </div>
          <p className="mt-2 hidden text-center text-[11px] text-muted-foreground md:block">
            {modelsReady ? "Search and reranking run in your browser." : "Loading local search models…"} Relevant snippets are sent to the LLM provider to generate answers.
          </p>
        </div>
      </div>
    </div>
  );
}
