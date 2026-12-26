"use client";

import { Send } from "lucide-react";
import Link from "next/link";
import { type FocusEvent, type MouseEvent, type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import type { Dictionary, NavGroup } from "@/content/types";
import { cn } from "@/lib/cn";
import type { Locale } from "@/lib/i18n";
import { site } from "@/lib/site";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { LogoMark } from "@/components/visuals/Logo";
import { MenuIcon } from "./MenuIcon";
import { NavGroupIcon } from "./NavGroupIcon";
import { useActiveSection } from "./useActiveSection";

type VerticalNavigationProps = {
  locale: Locale;
  nav: Dictionary["nav"];
  common: Dictionary["common"];
};

const OPEN_DELAY = 70;
const CLOSE_DELAY = 220;
const PICK_DELAY = 90;
const LIST_ID = "site-nav-list";

export function VerticalNavigation({ locale, nav, common }: VerticalNavigationProps) {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const links = useMemo(() => nav.groups.flatMap((group) => group.links), [nav.groups]);
  const active = useActiveSection(links);
  const navRef = useRef<HTMLElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const openTimer = useRef<number | undefined>(undefined);
  const pickTimer = useRef<number | undefined>(undefined);
  const pointerInside = useRef(false);
  const pointerType = useRef("mouse");

  const activeGroup = nav.groups.find((group) => group.links.some((link) => link.id === active));
  const shownId = picked ?? activeGroup?.id ?? nav.groups[0].id;

  const show = () => {
    window.clearTimeout(openTimer.current);
    setOpen(true);
  };

  const close = () => {
    window.clearTimeout(openTimer.current);
    window.clearTimeout(pickTimer.current);
    setOpen(false);
    setPicked(null);
  };

  useEffect(
    () => () => {
      window.clearTimeout(openTimer.current);
      window.clearTimeout(pickTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (!open) return;
    const dismiss = () => {
      setOpen(false);
      setPicked(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      buttonRef.current?.focus();
      dismiss();
    };
    const onPointerDown = (event: globalThis.PointerEvent) => {
      if (event.target instanceof Node && navRef.current?.contains(event.target)) return;
      dismiss();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  const onPointerEnter = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    pointerInside.current = true;
    window.clearTimeout(openTimer.current);
    openTimer.current = window.setTimeout(show, OPEN_DELAY);
  };

  const onPointerLeave = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    pointerInside.current = false;
    window.clearTimeout(openTimer.current);
    openTimer.current = window.setTimeout(close, CLOSE_DELAY);
  };

  const onFocus = (event: FocusEvent<HTMLElement>) => {
    if (event.target !== buttonRef.current && event.target.matches(":focus-visible")) show();
  };

  const onBlur = (event: FocusEvent) => {
    const next = event.relatedTarget;
    if (next instanceof Node && navRef.current?.contains(next)) return;
    if (!pointerInside.current) close();
  };

  const onGroupEnter = (event: PointerEvent, id: string) => {
    if (event.pointerType !== "mouse") return;
    window.clearTimeout(pickTimer.current);
    pickTimer.current = window.setTimeout(() => setPicked(id), open ? PICK_DELAY : 0);
  };

  const onGroupClick = (event: MouseEvent, id: string) => {
    if (pointerType.current !== "mouse" && (!open || shownId !== id)) {
      event.preventDefault();
      setPicked(id);
      show();
      return;
    }
    close();
  };

  return (
    <nav
      ref={navRef}
      aria-label={common.primaryNav}
      data-open={open}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      onPointerDown={(event) => {
        pointerType.current = event.pointerType;
      }}
      onKeyDown={() => {
        pointerType.current = "mouse";
      }}
      onFocus={onFocus}
      onBlur={onBlur}
      className="nav-capsule surface-glass fixed left-[var(--nav-gap)] top-1/2 z-50 hidden -translate-y-1/2 flex-col gap-3 overflow-hidden rounded-[2rem] py-3 lg:flex"
    >
      <div className="flex items-center">
        <Link href={`/${locale}`} aria-label={common.home} className="flex w-[var(--nav-w)] shrink-0 justify-center py-1">
          <LogoMark className="size-9" />
        </Link>
        <span aria-hidden className="nav-capsule-extra text-[1.0625rem] font-bold tracking-[-0.035em] text-ink">
          {site.name}
        </span>
      </div>

      <button
        ref={buttonRef}
        type="button"
        onClick={() => (open ? close() : show())}
        aria-expanded={open}
        aria-controls={LIST_ID}
        aria-label={open ? common.closeMenu : common.openMenu}
        data-cursor="button"
        className="ml-[calc((var(--nav-w)-2.5rem)/2)] flex size-10 shrink-0 items-center justify-center rounded-full text-ink transition-colors hover:bg-white/70"
      >
        <MenuIcon open={open} />
      </button>

      <ol id={LIST_ID} className="relative">
        {nav.groups.map((group) => (
          <GroupRow
            key={group.id}
            group={group}
            locale={locale}
            active={active}
            isActive={group.id === activeGroup?.id}
            shown={group.id === shownId}
            open={open}
            onEnter={(event) => onGroupEnter(event, group.id)}
            onFocus={() => setPicked(group.id)}
            onGroupClick={(event) => onGroupClick(event, group.id)}
            onLinkClick={close}
          />
        ))}
      </ol>

      <div className="flex w-[var(--nav-w)] justify-center">
        <LanguageSwitcher current={locale} label={common.language} orientation="vertical" />
      </div>

      <a
        href={site.telegram}
        target="_blank"
        rel="noopener noreferrer"
        data-cursor="button"
        className="mx-2.5 flex h-11 items-center overflow-hidden rounded-full bg-ink text-white transition-colors hover:bg-primary"
      >
        <span className="flex size-11 shrink-0 items-center justify-center">
          <Send aria-hidden className="size-4" />
        </span>
        <span aria-hidden className="nav-capsule-extra text-[0.9375rem] font-semibold">
          {nav.cta}
        </span>
        <span className="sr-only">
          {common.telegram} ({common.newTab})
        </span>
      </a>
    </nav>
  );
}

type GroupRowProps = {
  group: NavGroup;
  locale: Locale;
  active: string | null;
  isActive: boolean;
  shown: boolean;
  open: boolean;
  onEnter: (event: PointerEvent) => void;
  onFocus: () => void;
  onGroupClick: (event: MouseEvent) => void;
  onLinkClick: () => void;
};

function GroupRow({
  group,
  locale,
  active,
  isActive,
  shown,
  open,
  onEnter,
  onFocus,
  onGroupClick,
  onLinkClick,
}: GroupRowProps) {
  const highlighted = open && shown;

  return (
    <li>
      <a
        href={`/${locale}#${group.links[0].id}`}
        aria-label={group.label}
        onPointerEnter={onEnter}
        onFocus={onFocus}
        onClick={onGroupClick}
        className="group flex h-11 w-[calc(var(--nav-w)+var(--nav-labels-w))] items-center"
      >
        <span className="flex w-[var(--nav-w)] shrink-0 justify-center">
          <span
            className={cn(
              "flex size-10 items-center justify-center rounded-full transition-colors duration-300",
              isActive ? "bg-primary text-white" : highlighted ? "bg-white/80 text-primary" : "text-ink group-hover:bg-white/80",
            )}
          >
            <NavGroupIcon id={group.id} className="size-[1.15rem]" />
          </span>
        </span>
        <span
          className={cn(
            "nav-capsule-extra text-[1.0625rem] font-semibold tracking-[-0.025em]",
            highlighted ? "text-primary" : "text-ink",
          )}
        >
          {group.label}
        </span>
      </a>

      <ul data-shown={highlighted} inert={!highlighted} className="nav-capsule-links">
        {group.links.map((link) => (
          <li key={link.id}>
            <a
              href={`/${locale}#${link.id}`}
              onClick={onLinkClick}
              aria-current={link.id === active ? "location" : undefined}
              className={cn(
                "flex min-h-11 items-center rounded-2xl px-4 text-[0.9375rem] font-medium leading-tight transition-colors hover:bg-white/80 hover:text-primary",
                link.id === active ? "text-primary" : "text-ink",
              )}
            >
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </li>
  );
}
