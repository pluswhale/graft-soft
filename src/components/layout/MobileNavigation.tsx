"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Dictionary } from "@/content/types";
import { cn } from "@/lib/cn";
import type { Locale } from "@/lib/i18n";
import { site } from "@/lib/site";
import { Button } from "@/components/ui/Button";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { Wordmark } from "@/components/visuals/Logo";
import { MenuIcon } from "./MenuIcon";
import { NavGroupIcon } from "./NavGroupIcon";
import { useActiveSection } from "./useActiveSection";

type MobileNavigationProps = {
  locale: Locale;
  nav: Dictionary["nav"];
  common: Dictionary["common"];
};

const DRAWER_ID = "mobile-nav-drawer";

export function MobileNavigation({ locale, nav, common }: MobileNavigationProps) {
  const [open, setOpen] = useState(false);
  const links = useMemo(() => nav.groups.flatMap((group) => group.links), [nav.groups]);
  const active = useActiveSection(links);
  const openButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    const root = document.documentElement;
    if (open) {
      wasOpen.current = true;
      root.style.overflow = "hidden";
      closeButtonRef.current?.focus();
      const onKey = (event: KeyboardEvent) => {
        if (event.key === "Escape") setOpen(false);
      };
      document.addEventListener("keydown", onKey);
      return () => {
        root.style.overflow = "";
        document.removeEventListener("keydown", onKey);
      };
    }
    if (wasOpen.current) {
      wasOpen.current = false;
      openButtonRef.current?.focus({ preventScroll: true });
    }
  }, [open]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    const onChange = () => {
      if (desktop.matches) setOpen(false);
    };
    desktop.addEventListener("change", onChange);
    return () => desktop.removeEventListener("change", onChange);
  }, []);

  const close = () => setOpen(false);

  /**
   * The drawer locks the document (`overflow: hidden` on <html>) while open, so
   * the anchor's default hash scroll fires against a locked scroller and is
   * dropped. Skip the default action, close the drawer, then scroll manually
   * once the lock is released — smooth-animated like the CSS `scroll-behavior`
   * rule the rest of the site relies on (and still instant when the visitor
   * prefers reduced motion).
   */
  const onNavigate = (event: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    close();
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const target = document.getElementById(id);
        if (!target) {
          window.location.hash = id;
          return;
        }
        const smooth = window.matchMedia("(prefers-reduced-motion: no-preference)").matches;
        target.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
        history.pushState(null, "", `#${id}`);
      });
    });
  };

  return (
    <div className="lg:hidden">
      <header className="surface-glass fixed inset-x-3 top-3 z-50 h-14 rounded-full">
        <div className="flex h-full items-center justify-between pl-4 pr-1.5">
          <Link href={`/${locale}`} aria-label={common.home} className="rounded-lg">
            <Wordmark />
          </Link>
          <button
            ref={openButtonRef}
            type="button"
            onClick={() => setOpen(true)}
            aria-expanded={open}
            aria-controls={DRAWER_ID}
            className="flex h-11 items-center gap-3 rounded-full bg-white/80 pl-4 pr-3.5 text-ink"
          >
            <span className="font-mono text-[0.6875rem] uppercase tracking-[0.12em]">{common.menu}</span>
            <MenuIcon open={false} />
            <span className="sr-only">{common.openMenu}</span>
          </button>
        </div>
      </header>

      <div
        id={DRAWER_ID}
        role="dialog"
        aria-modal="true"
        aria-label={common.primaryNav}
        data-open={open}
        inert={!open}
        className="drawer fixed inset-0 z-[60] flex flex-col overflow-y-auto"
      >
        <div className="container-shell flex h-20 shrink-0 items-center justify-between">
          <Wordmark />
          <button
            ref={closeButtonRef}
            type="button"
            onClick={close}
            aria-label={common.closeMenu}
            className="flex size-11 items-center justify-center rounded-full bg-white/80 text-ink"
          >
            <MenuIcon open />
          </button>
        </div>

        <nav aria-label={common.primaryNav} className="container-shell flex flex-1 flex-col pb-8 pt-4">
          <ol className="grid gap-6">
            {nav.groups.map((group, index) => (
              <li key={group.id} className="nav-panel-item grid grid-cols-[2.5rem_1fr] items-baseline" style={{ "--i": index }}>
                <NavGroupIcon id={group.id} className="size-5 translate-y-0.5 text-primary" />
                <div>
                  <h2 className="text-[1.5rem] font-semibold leading-tight tracking-[-0.035em] text-ink">{group.label}</h2>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {group.links.map((link) => {
                      const isActive = link.id === active;
                      return (
                        <li key={link.id}>
                          <a
                            href={`/${locale}#${link.id}`}
                            onClick={(event) => onNavigate(event, link.id)}
                            aria-current={isActive ? "location" : undefined}
                            className={cn(
                              "flex min-h-11 items-center rounded-full border px-4 text-[0.9375rem] font-medium",
                              isActive ? "border-primary bg-primary text-white" : "border-white bg-white/65 text-ink",
                            )}
                          >
                            {link.label}
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </li>
            ))}
          </ol>

          <div className="nav-panel-item mt-auto pt-10" style={{ "--i": nav.groups.length }}>
            <Button href={site.telegram} external newTabLabel={common.newTab} icon="telegram" className="w-full" onClick={close}>
              {nav.cta}
            </Button>
            <div className="mt-6 flex items-center justify-between">
              <LanguageSwitcher current={locale} label={common.language} onNavigate={close} />
              <span className="font-mono text-[0.6875rem] tracking-[0.06em] text-ink-muted">{site.domain}</span>
            </div>
          </div>
        </nav>
      </div>
    </div>
  );
}
