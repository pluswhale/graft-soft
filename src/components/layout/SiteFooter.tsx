import {
  ArrowUp,
  AudioLines,
  Play,
  Send,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import type { Dictionary } from "@/content/types";
import type { Locale } from "@/lib/i18n";
import { site } from "@/lib/site";
import { Container } from "@/components/ui/Container";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { Wordmark } from "@/components/visuals/Logo";

type SiteFooterProps = {
  locale: Locale;
  dict: Dictionary;
};

const SOCIAL_ICONS: Record<string, LucideIcon> = {
  telegram: Send,
  tiktok: AudioLines,
  youtube: Play,
};

/** Знак X (Simple Icons, CC0) — Lucide не содержит брендовых иконок. */
function XLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z" />
    </svg>
  );
}

export function SiteFooter({ locale, dict }: SiteFooterProps) {
  const { footer, nav, common } = dict;

  return (
    <footer id="contact-footer" className="relative overflow-hidden border-t border-border bg-surface pt-12">
      <Container>
        <div className="footer-grid grid gap-12 md:grid-cols-12">
          <div className="footer-col-brand md:col-span-5">
            <Wordmark />
            <p className="mt-5 max-w-xs text-[0.9375rem] leading-relaxed text-ink-secondary">{footer.tagline}</p>
            <a
              href={site.url}
              className="mt-6 inline-block font-mono text-[0.8125rem] tracking-[0.04em] text-ink underline decoration-border-strong underline-offset-4 transition-colors hover:decoration-primary"
            >
              {site.domain}
            </a>
          </div>

          <nav aria-label={footer.sections} className="footer-col-nav md:col-span-4">
            <h2 className="footer-heading font-mono text-[0.75rem] font-semibold uppercase tracking-[0.12em] text-ink-muted">{footer.sections}</h2>
            <ul className="footer-nav-list mt-5 flex flex-col items-start gap-2">
              {nav.items.map((item) => (
                <li key={item.id}>
                  <a
                    href={`/${locale}#${item.id}`}
                    className="text-[0.9375rem] text-ink-secondary transition-colors hover:text-primary"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="footer-col-contact md:col-span-3">
            <h2 className="footer-heading font-mono text-[0.75rem] font-semibold uppercase tracking-[0.12em] text-ink-muted">{footer.contact}</h2>
            <a
              href={site.telegram}
              target="_blank"
              rel="noopener noreferrer"
              className="footer-contact-link mt-5 inline-flex items-center gap-2 text-[0.9375rem] text-ink-secondary transition-colors hover:text-primary"
            >
              <Send aria-hidden className="size-4" />
              {site.telegramHandle}
              <span className="sr-only">({common.newTab})</span>
            </a>
            <h2 className="footer-heading mt-5 font-mono text-[0.75rem] font-semibold uppercase tracking-[0.12em] text-ink-muted">{footer.social}</h2>
            <ul className="footer-social-list mt-5 space-y-2">
              {site.socials.map((social) => {
                const Icon = SOCIAL_ICONS[social.icon] ?? Send;
                return (
                  <li key={social.label}>
                    <a
                      href={social.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-[0.9375rem] text-ink-secondary transition-colors hover:text-primary"
                    >
                      {social.icon === "x" ? (
                        <XLogo className="size-3.5" />
                      ) : (
                        <Icon aria-hidden className="size-4" />
                      )}
                      {social.label}
                      <span className="sr-only">({common.newTab})</span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        <div className="footer-bottom mt-10 flex items-center justify-between border-t border-border py-6 text-[0.8125rem] text-ink-muted">
          <div className="flex items-center gap-8">
            <span>{footer.rights}</span>
            <LanguageSwitcher current={locale} label={common.language} />
            <Link href={`/${locale}/privacy`} className="transition-colors hover:text-ink">
              {footer.privacy}
            </Link>
          </div>
          <a href="#top" className="inline-flex items-center gap-2 transition-colors hover:text-ink">
            {common.backToTop}
            <ArrowUp aria-hidden className="size-3.5" />
          </a>
        </div>
      </Container>

      <p
        aria-hidden
        className="footer-watermark pointer-events-none select-none px-3 text-center text-[clamp(3rem,11vw,9rem)] font-extrabold leading-[0.72] tracking-[-0.065em] bg-[linear-gradient(to_bottom,var(--color-surface-muted)_20%,var(--color-surface))] bg-clip-text text-transparent"
      >
        Graftsoft
      </p>
    </footer>
  );
}
