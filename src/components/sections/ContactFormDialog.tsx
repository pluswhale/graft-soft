"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowUpRight, X } from "lucide-react";
import type { Dictionary } from "@/content/types";
import { ContactForm } from "@/components/sections/ContactForm";

type ContactFormDialogProps = {
  form: Dictionary["contact"]["form"];
};

export function ContactFormDialog({ form }: ContactFormDialogProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        data-cursor="button"
        className="group flex w-full max-w-[34rem] items-center justify-between gap-6 rounded-[22px] border border-border-strong bg-surface px-6 py-5 text-left shadow-soft transition-[border-color,box-shadow] duration-300 hover:border-primary hover:shadow-float"
      >
        <span className="grid gap-1.5">
          <span className="text-[1.0625rem] font-semibold tracking-[-0.01em] text-ink">{form.trigger}</span>
          <span className="font-mono text-[0.75rem] tracking-[0.02em] text-ink-muted">{form.triggerNote}</span>
        </span>
        <span
          aria-hidden
          className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-white shadow-[0_12px_28px_-14px_rgb(49_94_251/0.8)] transition-transform duration-500 ease-[var(--ease-expo)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
        >
          <ArrowUpRight className="size-[1.1rem]" strokeWidth={2} />
        </span>
      </button>

      {open
        ? createPortal(
            <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center sm:p-6">
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={form.close}
                className="dialog-backdrop absolute inset-0 cursor-default"
                tabIndex={-1}
              />
              <div
                role="dialog"
                aria-modal="true"
                aria-label={form.title}
                className="dialog-panel relative max-h-[calc(100dvh-2rem)] w-full max-w-xl overflow-y-auto rounded-[28px] border border-border bg-surface p-6 shadow-float sm:p-8"
              >
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label={form.close}
                  data-cursor="button"
                  className="absolute top-5 right-5 grid size-10 place-items-center rounded-full border border-border text-ink-secondary transition-colors hover:border-ink hover:text-ink"
                >
                  <X aria-hidden className="size-[1.05rem]" strokeWidth={2} />
                </button>
                <div className="pr-12">
                  <ContactForm form={form} />
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
