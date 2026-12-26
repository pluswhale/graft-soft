"use client";

import { ArrowUp, ArrowUpRight, RotateCcw, Send, Square, X } from "lucide-react";
import Link from "next/link";
import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from "react";
import type { Dictionary } from "@/content/types";
import { AssistantError, streamAnswer } from "@/lib/assistant-client";
import { ASSISTANT_LIMITS, type AssistantErrorCode, type AssistantMessage } from "@/lib/assistant-protocol";
import type { Locale } from "@/lib/i18n";
import { site } from "@/lib/site";
import { LogoMark } from "@/components/visuals/Logo";
import { AnswerText } from "./AnswerText";

type AssistantPanelProps = {
  open: boolean;
  locale: Locale;
  copy: Dictionary["assistant"];
  newTabLabel: string;
  onClose: (restoreFocus: boolean) => void;
};

const iconButton =
  "flex size-11 items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-white hover:text-ink";

export function AssistantPanel({ open, locale, copy, newTabLabel, onClose }: AssistantPanelProps) {
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [answer, setAnswer] = useState<string | null>(null);
  const [error, setError] = useState<AssistantErrorCode | null>(null);
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState("");
  const panelRef = useRef<HTMLDivElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const followRef = useRef(true);
  const busy = answer !== null;

  useEffect(() => {
    if (open) inputRef.current?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => () => abortRef.current?.abort(), []);

  useEffect(() => {
    const viewport = window.visualViewport;
    const panel = panelRef.current;
    if (!open || !viewport || !panel) return;
    const fit = () => {
      panel.style.setProperty("--view-top", `${viewport.offsetTop}px`);
      panel.style.setProperty("--view-height", `${viewport.height}px`);
    };
    fit();
    viewport.addEventListener("resize", fit);
    viewport.addEventListener("scroll", fit);
    return () => {
      viewport.removeEventListener("resize", fit);
      viewport.removeEventListener("scroll", fit);
    };
  }, [open]);

  useEffect(() => {
    const log = logRef.current;
    if (log && followRef.current) log.scrollTop = log.scrollHeight;
  }, [messages, answer, error]);

  const run = async (history: AssistantMessage[]) => {
    const abort = new AbortController();
    abortRef.current = abort;
    followRef.current = true;
    setMessages(history);
    setError(null);
    setAnswer("");
    setStatus(copy.thinking);

    let text = "";
    let failure: AssistantErrorCode | null = null;
    try {
      for await (const delta of streamAnswer(locale, history, abort.signal)) {
        text += delta;
        setAnswer(text);
      }
      if (!text.trim()) failure = "upstream";
    } catch (reason) {
      if (!abort.signal.aborted) failure = reason instanceof AssistantError ? reason.code : "upstream";
    }
    if (abortRef.current !== abort) return;

    abortRef.current = null;
    setAnswer(null);
    if (failure) {
      setError(failure);
      setStatus(copy.errors[failure]);
      return;
    }
    if (text.trim()) setMessages([...history, { role: "assistant", content: text }]);
    setStatus(copy.answerReady);
  };

  const ask = (question: string) => {
    const content = question.trim();
    if (!content || busy) return;
    const history = error ? messages.slice(0, -1) : messages;
    setDraft("");
    void run([...history, { role: "user", content }]);
  };

  const restart = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setMessages([]);
    setAnswer(null);
    setError(null);
    setStatus("");
    inputRef.current?.focus();
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    ask(draft);
  };

  const onInputKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    ask(draft);
  };

  const onInternalLink = () => {
    if (!window.matchMedia("(min-width: 64rem)").matches) onClose(false);
  };

  const lastQuestion = messages.findLast((message) => message.role === "user")?.content;
  const telegramHref = lastQuestion ? `${site.telegram}?text=${encodeURIComponent(lastQuestion)}` : site.telegram;

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-labelledby="assistant-title"
      data-open={open}
      inert={!open}
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose(true);
      }}
      className="assistant-panel surface-glass fixed z-[70] flex flex-col overflow-hidden"
    >
      <header className="flex items-center gap-3 pl-5 pr-3 pt-3">
        <LogoMark className="size-9 shrink-0" />
        <div className="min-w-0 flex-1">
          <h2 id="assistant-title" className="truncate text-[1.0625rem] font-semibold tracking-[-0.025em]">
            {copy.title}
          </h2>
          <p className="truncate text-[0.8125rem] text-ink-secondary">{copy.subtitle}</p>
        </div>
        {messages.length > 0 ? (
          <button type="button" onClick={restart} aria-label={copy.restart} title={copy.restart} className={iconButton}>
            <RotateCcw aria-hidden className="size-4" />
          </button>
        ) : null}
        <button type="button" onClick={() => onClose(true)} aria-label={copy.close} className={iconButton}>
          <X aria-hidden className="size-5" />
        </button>
      </header>
      <div aria-hidden className="assistant-line mt-3 h-px shrink-0" />

      <div
        ref={logRef}
        tabIndex={0}
        aria-label={copy.title}
        role="region"
        onScroll={({ currentTarget: log }) => {
          followRef.current = log.scrollHeight - log.scrollTop - log.clientHeight < 48;
        }}
        className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-5 py-5"
      >
        {messages.length === 0 ? (
          <div className="mt-auto">
            <p className="max-w-[18rem] text-[1.625rem] font-semibold leading-[1.12] tracking-[-0.04em]">{copy.greeting}</p>
            <ul className="mt-6 border-t border-border-strong">
              {copy.suggestions.map((suggestion) => (
                <li key={suggestion} className="border-b border-border-strong">
                  <button
                    type="button"
                    onClick={() => ask(suggestion)}
                    className="group flex min-h-12 w-full items-center justify-between gap-4 py-2.5 text-left text-[0.9375rem] text-ink transition-colors hover:text-primary"
                  >
                    {suggestion}
                    <ArrowUpRight
                      aria-hidden
                      className="size-4 shrink-0 text-ink-muted transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary"
                    />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {messages.map((message, index) =>
          message.role === "user" ? (
            <p
              key={index}
              className="max-w-[85%] self-end whitespace-pre-wrap rounded-[20px_20px_6px_20px] bg-night px-4 py-2.5 text-[0.9375rem] leading-relaxed text-white [overflow-wrap:anywhere]"
            >
              <span className="sr-only">{copy.you}: </span>
              {message.content}
            </p>
          ) : (
            <div key={index} className="assistant-answer">
              <AnswerText text={message.content} streaming={false} newTabLabel={newTabLabel} onInternalLink={onInternalLink} />
            </div>
          ),
        )}

        {busy ? (
          <div className="assistant-answer" data-streaming="">
            {answer ? (
              <AnswerText text={answer} streaming newTabLabel={newTabLabel} onInternalLink={onInternalLink} />
            ) : (
              <p className="text-[0.9375rem] text-ink-secondary">{copy.thinking}…</p>
            )}
          </div>
        ) : null}

        {error ? (
          <div className="border-y border-border-strong py-3 text-[0.9375rem] leading-relaxed">
            <p>{copy.errors[error]}</p>
            <button
              type="button"
              onClick={() => void run(messages)}
              className="mt-1 min-h-11 font-semibold text-primary underline underline-offset-4"
            >
              {copy.retry}
            </button>
          </div>
        ) : null}
      </div>

      <p role="status" className="sr-only">
        {status}
      </p>

      <div className="px-3 pb-3">
        <form
          onSubmit={onSubmit}
          className="flex items-end gap-2 rounded-[24px] bg-surface p-1.5 pl-4 shadow-[inset_0_0_0_1px_var(--color-border-strong)] focus-within:shadow-[inset_0_0_0_2px_var(--color-primary)]"
        >
          <textarea
            ref={inputRef}
            rows={1}
            value={draft}
            maxLength={ASSISTANT_LIMITS.questionChars}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onInputKey}
            aria-label={copy.inputLabel}
            placeholder={copy.placeholder}
            enterKeyHint="send"
            className="field-sizing-content max-h-32 min-h-11 flex-1 resize-none bg-transparent py-2.5 text-base leading-6 outline-none placeholder:text-ink-muted"
          />
          {busy ? (
            <button
              type="button"
              onClick={() => abortRef.current?.abort()}
              aria-label={copy.stop}
              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-night text-white"
            >
              <Square aria-hidden className="size-3.5 fill-current" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!draft.trim()}
              aria-label={copy.send}
              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-white transition-colors hover:bg-primary-hover disabled:bg-surface-muted disabled:text-ink-muted"
            >
              <ArrowUp aria-hidden className="size-5" />
            </button>
          )}
        </form>

        <div className="mt-2.5 flex items-start justify-between gap-x-4 px-2 max-[359px]:flex-col text-[0.75rem] leading-snug text-ink-secondary">
          <p>
            {copy.notice}{" "}
            <Link
              href={`/${locale}/privacy`}
              onClick={onInternalLink}
              className="underline underline-offset-2 hover:text-ink"
            >
              {copy.noticeLink}
            </Link>
          </p>
          <a
            href={telegramHref}
            target="_blank"
            rel="noopener noreferrer"
            className="-my-1 inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap font-semibold text-ink hover:text-primary"
          >
            <Send aria-hidden className="size-3.5" />
            {copy.human}
            <span className="sr-only">({newTabLabel})</span>
          </a>
        </div>
      </div>
    </div>
  );
}
