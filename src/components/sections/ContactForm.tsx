"use client";

import { useState, type FormEvent } from "react";
import { ArrowUpRight, Loader2 } from "lucide-react";
import type { Dictionary } from "@/content/types";

type ContactFormProps = {
  form: Dictionary["contact"]["form"];
};

type FormStatus = "idle" | "sending" | "sent";

const fieldClass =
  "w-full rounded-2xl border border-border bg-surface px-5 py-3.5 text-[0.95rem] leading-snug text-ink placeholder:text-ink-muted transition-colors duration-300 focus:border-primary focus:outline-none";

const labelClass = "font-mono text-[0.75rem] uppercase tracking-[0.12em] text-ink-muted";

export function ContactForm({ form }: ContactFormProps) {
  const [status, setStatus] = useState<FormStatus>("idle");
  // Конфигурация из калькулятора стоимости (шаг 9): сохраняется при клике
  // «Зафиксировать расчёт» и подставляется в запрос один раз.
  const [problem, setProblem] = useState(() => {
    if (typeof window === "undefined") return "";
    try {
      return window.sessionStorage.getItem("graftsoft-pricing-config") ?? "";
    } catch {
      return "";
    }
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status !== "idle") return;
    setStatus("sending");
    // Visual-only submission for now: the form is not delivered anywhere yet.
    window.setTimeout(() => {
      setStatus("sent");
      try {
        window.sessionStorage.removeItem("graftsoft-pricing-config");
      } catch {
        // ignore
      }
    }, 900);
  }

  return (
    <div>
      <h3 className={labelClass}>{form.title}</h3>

      {status === "sent" ? (
        <div
          role="status"
          className="mt-5 flex flex-col items-start gap-4 rounded-3xl border border-border bg-surface-muted px-6 py-8 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-[1.0625rem] font-medium leading-snug text-ink">{form.success}</p>
          <button
            type="button"
            onClick={() => setStatus("idle")}
            data-cursor="button"
            className="group inline-flex min-h-13 shrink-0 items-center justify-center gap-3 rounded-full border border-border-strong bg-surface px-6 text-[0.95rem] font-semibold tracking-[-0.01em] text-ink transition-colors hover:border-ink"
          >
            <span className="roll">
              <span>{form.again}</span>
              <span aria-hidden>{form.again}</span>
            </span>
            <ArrowUpRight aria-hidden className="size-[1.1rem]" strokeWidth={2} />
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <label htmlFor="contact-who" className={labelClass}>
              {form.who}
            </label>
            <input
              id="contact-who"
              name="who"
              type="text"
              required
              autoComplete="name"
              placeholder={form.whoPlaceholder}
              autoFocus
              className={fieldClass}
            />
          </div>

          <div className="grid gap-2">
            <label htmlFor="contact-phone" className={labelClass}>
              {form.phone}
            </label>
            <input
              id="contact-phone"
              name="phone"
              type="tel"
              required
              autoComplete="tel"
              placeholder={form.phonePlaceholder}
              className={fieldClass}
            />
          </div>

          <div className="grid gap-2 sm:col-span-2">
            <label htmlFor="contact-problem" className={labelClass}>
              {form.problem}
            </label>
            <textarea
              id="contact-problem"
              name="problem"
              required
              rows={4}
              value={problem}
              onChange={(event) => setProblem(event.target.value)}
              placeholder={form.problemPlaceholder}
              className={`${fieldClass} resize-none`}
            />
          </div>

          <div className="grid gap-2 sm:col-span-2">
            <label htmlFor="contact-time" className={labelClass}>
              {form.time}
            </label>
            <input
              id="contact-time"
              name="time"
              type="text"
              placeholder={form.timePlaceholder}
              className={fieldClass}
            />
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={status === "sending"}
              data-cursor="button"
              className="group inline-flex min-h-13 items-center justify-center gap-3 rounded-full bg-primary px-6 text-[0.95rem] font-semibold tracking-[-0.01em] text-white shadow-[0_12px_28px_-14px_rgb(49_94_251/0.8)] transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-70"
            >
              {status === "sending" ? (
                <>
                  <span>{form.sending}</span>
                  <Loader2 aria-hidden className="size-[1.05rem] animate-spin" strokeWidth={2} />
                </>
              ) : (
                <>
                  <span className="roll">
                    <span>{form.submit}</span>
                    <span aria-hidden>{form.submit}</span>
                  </span>
                  <span className="transition-transform duration-500 ease-[var(--ease-expo)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                    <ArrowUpRight aria-hidden className="size-[1.1rem]" strokeWidth={2} />
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
