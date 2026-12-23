import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Manrope } from "next/font/google";
import { notFound } from "next/navigation";
import { getDictionary } from "@/content";
import { isLocale, locales } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import { site } from "@/lib/site";
import { MobileNavigation } from "@/components/layout/MobileNavigation";
import { MarkerTuner } from "@/components/layout/MarkerTuner";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { VerticalNavigation } from "@/components/layout/VerticalNavigation";
import { CustomCursor } from "@/components/motion/CustomCursor";
import { MotionRuntime } from "@/components/motion/MotionRuntime";
import "../globals.css";

const manrope = Manrope({
  subsets: ["latin", "cyrillic"],
  variable: "--font-manrope",
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin", "cyrillic"],
  weight: ["400", "500"],
  variable: "--font-plex-mono",
  display: "swap",
});

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export const viewport: Viewport = {
  themeColor: "#f7f9fc",
  colorScheme: "light",
};

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const { meta } = getDictionary(lang);

  return {
    ...pageMetadata({ locale: lang, path: "", ...meta }),
    metadataBase: new URL(site.url),
    applicationName: site.name,
    icons: {
      icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
      apple: "/apple-icon.png",
    },
    formatDetection: { telephone: false, email: false, address: false },
  };
}

export default async function LocaleLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = getDictionary(lang);

  return (
    <html lang={lang} className={`${manrope.variable} ${plexMono.variable}`}>
      <body>
        <a
          href="#main"
          className="sr-only z-[200] rounded-full bg-ink px-5 py-3 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          {dict.common.skipToContent}
        </a>
        <VerticalNavigation locale={lang} nav={dict.nav} common={dict.common} />
        <MobileNavigation locale={lang} nav={dict.nav} common={dict.common} />
        <div className="lg:pl-[var(--rail-w)]">
          <main id="main" tabIndex={-1} className="outline-none">
            {children}
          </main>
          <SiteFooter locale={lang} dict={dict} />
        </div>
        <MotionRuntime />
        <CustomCursor />
        <MarkerTuner
          labels={[
            { id: "studio", label: dict.studio.eyebrow },
            { id: "services", label: dict.services.eyebrow },
            { id: "process", label: dict.process.eyebrow },
            { id: "stages", label: dict.stages.eyebrow },
            { id: "cases", label: dict.cases.eyebrow },
            { id: "engagement", label: dict.engagement.eyebrow },
            { id: "pricing", label: dict.pricing.eyebrow },
            { id: "contact", label: dict.contact.eyebrow },
          ]}
        />
      </body>
    </html>
  );
}
