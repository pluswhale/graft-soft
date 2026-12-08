"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Activity, AlertCircle, ArrowUp, Ban, Gauge, Loader2, Merge, MoveHorizontal, Sofa, Sparkles } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useAppState } from "@/components/app-state";
import { LogoMark } from "@/components/shell/logo";
import { Button } from "@/components/ui/button";
import { runAgent, type AgentStatus } from "@/lib/agent/run";
import { LIMITS } from "@/lib/chat-protocol";
import { db } from "@/lib/db";
import { fmtCost, fmtMs } from "@/lib/format";
import { diffPlans } from "@/lib/plan/diff";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";
import type { AgentStep, ChatMessage, Trace } from "@/lib/types";
import { AreaChanges, StepList } from "./steps";

const MIN_INTERVAL_MS = 4_000;
const DEBOUNCE_MS = 400;
const MAX_SESSION_MESSAGES = 30;
const STEP_DELAY_MS = 450;

export const SUGGESTIONS = [
  { icon: Merge, text: "Merge the kitchen and the living room" },
  { icon: MoveHorizontal, text: "Make the bedroom 1 m wider using the hallway" },
  { icon: Ban, text: "Remove the wall between the bathroom and the hallway" },
  { icon: Sofa, text: "Furnish the living room for a family of four" },
];

interface Streaming {
  text: string;
  steps: AgentStep[];
  status: AgentStatus | null;
}

const newId = () => crypto.randomUUID();

function withBold(text: string) {
  return text.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <strong key={i} className="font-semibold text-foreground">{part}</strong> : part));
}

function StatusLine({ status, now }: { status: AgentStatus | null; now: number }) {
  if (!status) return null;
  if (status.kind === "retrying") {
    const left = Math.max(0, Math.ceil((status.until - now) / 1000));
    return (
      <div className="inline-flex items-center gap-2 rounded-full border border-warning/40 bg-warning/10 px-3 py-1 text-xs text-[oklch(0.45_0.1_60)]" role="status">
        <Gauge className="size-3.5" /> Busy, retrying in {left}s…
      </div>
    );
  }
  return (
    <div className="inline-flex items-center gap-2 text-xs text-muted-foreground" role="status">
      <span className="relative flex size-2">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary/50" />
        <span className="relative inline-flex size-2 rounded-full bg-primary" />
      </span>
      {status.kind === "tool" ? "Applying changes and validating…" : "Planning the changes…"}
    </div>
  );
}

function AssistantMessage({ message, trace, onTrace }: { message: Pick<ChatMessage, "content" | "steps" | "areas" | "status" | "error">; trace?: Trace; onTrace?: () => void }) {
  return (
    <div className="flex gap-3">
      <LogoMark className="mt-0.5 size-7 shrink-0" />
      <div className="min-w-0 flex-1 space-y-2.5">
        <StepList steps={message.steps} />
        {message.areas && <AreaChanges areas={message.areas} />}
        {message.content && <p className="text-[14px] leading-relaxed whitespace-pre-wrap text-foreground/90">{withBold(message.content)}</p>}
        {message.error && (
          <p className="inline-flex items-center gap-1.5 rounded-lg border border-destructive/20 bg-destructive/5 px-2.5 py-1.5 text-xs text-destructive">
            <AlertCircle className="size-3.5" /> {message.error}
          </p>
        )}
        {trace && (
          <button
            type="button"
            onClick={onTrace}
            className="inline-flex items-center gap-2 rounded-md px-1 text-[11px] text-muted-foreground transition-colors hover:text-primary"
          >
            <Activity className="size-3" />
            {fmtMs(trace.totalMs)} · {trace.steps.filter((s) => s.kind === "llm").length} LLM calls · {fmtCost(trace.totalCost)}
            {trace.retries > 0 && <span className="text-warning">· {trace.retries} retries</span>}
          </button>
        )}
      </div>
    </div>
  );
}

function EmptyState({ onPick, disabled }: { onPick: (q: string) => void; disabled: boolean }) {
  return (
    <div className="flex min-h-full flex-col justify-center px-1 py-4 lg:py-6">
      <div className="hidden w-fit items-center gap-1.5 rounded-full border border-primary/15 bg-accent px-2.5 py-1 text-[11px] font-medium text-accent-foreground lg:inline-flex">
        <Sparkles className="size-3" /> Text-to-plan copilot
      </div>
      <h1 className="text-base font-semibold tracking-tight lg:mt-3 lg:text-xl">Edit the plan in plain words</h1>
      <p className="mt-1.5 hidden text-sm leading-relaxed text-muted-foreground lg:block">
        The model never draws. It calls typed operations; code computes the geometry and a validator checks load-bearing walls, room sizes, doors and furniture.
      </p>
      <div className="mt-3 grid gap-2 lg:mt-5">
        {SUGGESTIONS.map(({ icon: Icon, text }) => (
          <button
            key={text}
            type="button"
            disabled={disabled}
            onClick={() => onPick(text)}
            data-suggestion={text}
            className="group flex items-center gap-3 rounded-xl border bg-card/90 px-3 py-2 text-left text-[13px] shadow-xs lg:py-2.5 transition-all hover:-translate-y-px hover:border-primary/30 hover:shadow-sm disabled:opacity-60"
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
  const { plan, commit, setLivePlan, setBusy, setActiveTraceId, setTraceOpen, capacityUntil, setCapacityUntil, snapshot } = useAppState();
  const messages = useLiveQuery(() => db.messages.orderBy("createdAt").toArray(), []);
  const traces = useLiveQuery(async () => {
    const ids = (messages ?? []).map((m) => m.traceId).filter((id): id is string => !!id);
    const rows = await db.traces.bulkGet(ids);
    return new Map(rows.filter((t) => !!t).map((t) => [t.id, t]));
  }, [messages]);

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
    if (el && (messages?.length || streaming)) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages?.length, streaming, streaming?.steps.length, streaming?.text]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const send = useCallback(
    async (raw: string) => {
      const request = raw.trim().slice(0, LIMITS.userMessageChars);
      const t = Date.now();
      if (!request || busy || !plan || !snapshot || t - lastSendRef.current < DEBOUNCE_MS) return;
      if (cooldownUntil > t || capacityUntil > t) return;
      if (userCount >= MAX_SESSION_MESSAGES) {
        setNotice(`This demo session is limited to ${MAX_SESSION_MESSAGES} messages. Reset the demo to continue.`);
        return;
      }
      lastSendRef.current = t;
      setNotice(null);
      setDraft("");
      const startPlan = plan;
      const history = (messages ?? []).filter((m) => m.status === "done" && m.content).map((m) => ({ role: m.role, content: m.content }));
      await db.messages.add({ id: newId(), role: "user", content: request, steps: [], status: "done", createdAt: t });
      setStreaming({ text: "", steps: [], status: { kind: "thinking" } });
      setBusy(true);
      const controller = new AbortController();
      abortRef.current = controller;
      const focus = new Set<string>();

      try {
        const result = await runAgent({
          request,
          history,
          plan: startPlan,
          signal: controller.signal,
          stepDelayMs: STEP_DELAY_MS,
          callbacks: {
            onText: (text) => setStreaming((s) => s && { ...s, text }),
            onStatus: (status) => setStreaming((s) => s && { ...s, status }),
            onSteps: (steps) => setStreaming((s) => s && { ...s, steps }),
            onPlan: (p, ids) => {
              ids.forEach((id) => focus.add(id));
              setLivePlan(p, ids);
            },
          },
        });

        if (result.error?.code === "capacity") setCapacityUntil(Date.now() + (result.error.retryAfterSec ?? 60) * 1000);
        if (result.error?.code === "too_many_requests") setCooldownUntil(Date.now() + (result.error.retryAfterSec ?? 30) * 1000);
        const softError = result.error && (result.error.code === "capacity" || result.error.code === "too_many_requests");

        let snapshotId: number | undefined;
        let areas: ChatMessage["areas"];
        if (result.changed) {
          snapshotId = await commit(result.plan, request, "agent", { before: startPlan, focus: [...focus] });
          areas = diffPlans(startPlan, result.plan).rooms;
        } else setLivePlan(null);
        await db.traces.put(result.trace);
        await db.messages.add({
          id: newId(),
          role: "assistant",
          content: result.answer,
          steps: result.steps,
          traceId: result.trace.id,
          snapshotId,
          areas,
          status: result.error && !result.answer ? "error" : "done",
          error: softError ? "The demo is busy right now. Please try again in a minute." : result.error?.message,
          createdAt: Date.now(),
        });
        setActiveTraceId(result.trace.id);
      } catch {
        setLivePlan(null);
        if (!controller.signal.aborted) {
          await db.messages.add({ id: newId(), role: "assistant", content: "", steps: [], status: "error", error: "Something went wrong. Please try again.", createdAt: Date.now() });
        }
      } finally {
        setStreaming(null);
        setBusy(false);
        setCooldownUntil((c) => Math.max(c, t + MIN_INTERVAL_MS));
        abortRef.current = null;
        textareaRef.current?.focus();
      }
    },
    [busy, plan, snapshot, cooldownUntil, capacityUntil, userCount, messages, setBusy, setLivePlan, commit, setCapacityUntil, setActiveTraceId],
  );

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void send(draft);
    }
  };

  const sendDisabled = !draft.trim() || busy || coolingDown || atCapacity || !plan;
  const empty = messages !== undefined && messages.length === 0 && !streaming;
  const used = new Set((messages ?? []).filter((m) => m.role === "user").map((m) => m.content));
  const next = SUGGESTIONS.filter((s) => !used.has(s.text)).slice(0, 2);

  return (
    <div className="flex h-full min-h-0 flex-col">
      {atCapacity && (
        <div className="flex items-center justify-center gap-2 border-b border-warning/30 bg-warning/10 px-4 py-2 text-xs text-[oklch(0.45_0.1_60)]" role="status">
          <Gauge className="size-4" />
          Demo is at capacity, try again in a minute.
          <span className="font-mono tabular-nums">{Math.ceil((capacityUntil - now) / 1000)}s</span>
        </div>
      )}
      <div ref={scrollRef} className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-4 md:px-5" data-chat-scroll>
        {empty ? (
          <EmptyState onPick={(q) => void send(q)} disabled={busy || coolingDown || atCapacity || !plan} />
        ) : (
          <div className="space-y-5 py-5">
            {messages?.map((m) =>
              m.role === "user" ? (
                <div key={m.id} className="flex justify-end">
                  <div className="max-w-[88%] rounded-2xl rounded-br-md bg-primary px-3.5 py-2 text-[14px] leading-relaxed text-primary-foreground shadow-xs">{m.content}</div>
                </div>
              ) : (
                <AssistantMessage
                  key={m.id}
                  message={m}
                  trace={m.traceId ? traces?.get(m.traceId) : undefined}
                  onTrace={() => {
                    if (m.traceId) setActiveTraceId(m.traceId);
                    setTraceOpen(true);
                  }}
                />
              ),
            )}
            {streaming && (
              <div className="flex gap-3">
                <LogoMark className="mt-0.5 size-7 shrink-0" />
                <div className="min-w-0 flex-1 space-y-2.5">
                  <StepList steps={streaming.steps} />
                  {streaming.text && <p className="text-[14px] leading-relaxed whitespace-pre-wrap text-foreground/90">{withBold(streaming.text)}</p>}
                  <StatusLine status={streaming.status} now={now} />
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="shrink-0 border-t bg-card/70 px-4 pt-3 pb-3 md:px-5">
        {notice && <p className="mb-2 text-xs text-muted-foreground">{notice}</p>}
        {!empty && next.length > 0 && !busy && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {next.map((s) => (
              <button
                key={s.text}
                type="button"
                disabled={coolingDown || atCapacity}
                onClick={() => void send(s.text)}
                data-suggestion={s.text}
                className="inline-flex max-w-full items-center gap-1.5 rounded-full border bg-card px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:border-primary/30 hover:text-foreground disabled:opacity-50"
              >
                <s.icon className="size-3 shrink-0" />
                <span className="truncate">{s.text}</span>
              </button>
            ))}
          </div>
        )}
        <div className="rounded-2xl border bg-card shadow-sm transition-shadow focus-within:border-primary/40 focus-within:ring-3 focus-within:ring-primary/10">
          <textarea
            ref={textareaRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value.slice(0, LIMITS.userMessageChars))}
            onKeyDown={onKeyDown}
            rows={1}
            placeholder="Describe a change to the plan…"
            aria-label="Message"
            className="field-sizing-content max-h-32 min-h-11 w-full resize-none bg-transparent px-3.5 pt-3 text-[14px] outline-none placeholder:text-muted-foreground"
          />
          <div className="flex items-center gap-2 px-2.5 pb-2">
            <span className="text-[11px] text-muted-foreground">Enter to send</span>
            <div className="ml-auto flex items-center gap-2">
              {coolingDown && !busy && (
                <span className="text-[11px] text-muted-foreground tabular-nums" role="status">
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
      </div>
    </div>
  );
}
