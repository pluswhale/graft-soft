import { notFound } from "next/navigation";
import { getDictionary } from "@/content";
import { listCases } from "@/content/cases";
import { isLocale } from "@/lib/i18n";
import { homeSchema } from "@/lib/schema";
import { IntegrationsSection } from "@/components/sections/IntegrationsSection";
import { CasesSection } from "@/components/sections/CasesSection";
import { ContactSection } from "@/components/sections/ContactSection";
import { EngagementSection } from "@/components/sections/EngagementSection";
import { PricingSection } from "@/components/sections/PricingSection";
import { BeforeAfterSection } from "@/components/sections/BeforeAfterSection";
import { BrandTouchSection } from "@/components/sections/BrandTouchSection";
import { FaqSection } from "@/components/sections/FaqSection";
import { FloatingCtaPanel } from "@/components/layout/FloatingCtaPanel";
import { HeroSection } from "@/components/sections/HeroSection";
import { AgentAtWorkSection } from "@/components/sections/AgentAtWorkSection";
import { ProcessSection } from "@/components/sections/ProcessSection";
import { WorkStagesSection } from "@/components/sections/WorkStagesSection";
import { SecuritySection } from "@/components/sections/SecuritySection";
import { ServicesSection } from "@/components/sections/ServicesSection";
import { StudioSection } from "@/components/sections/StudioSection";
import { JsonLd } from "@/components/seo/JsonLd";

export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = getDictionary(lang);
  const newTab = dict.common.newTab;
  const featured = (await listCases(lang)).filter((item) => item.featured);

  return (
    <>
      <FloatingCtaPanel
        primaryCta={dict.hero.primaryCta}
        secondaryCta={dict.hero.secondaryCta}
        primaryHref="#contact-footer"
      />
      <HeroSection hero={dict.hero} />
      <StudioSection studio={dict.studio} />
      <AgentAtWorkSection agentAtWork={dict.agentAtWork} />
      <ServicesSection services={dict.services} swipeHint={dict.common.swipe} />
      <IntegrationsSection integrations={dict.integrations} />
      <ProcessSection process={dict.process} />
      <WorkStagesSection stages={dict.stages} />
      <SecuritySection security={dict.security} locale={lang} />
      <CasesSection locale={lang} cases={dict.cases} common={dict.common} caseStudy={dict.caseStudy} featured={featured} />
      <BrandTouchSection brandTouch={dict.brandTouch} newTabLabel={newTab} />
      <EngagementSection engagement={dict.engagement} newTabLabel={newTab} swipeHint={dict.common.swipe} />
      <PricingSection pricing={dict.pricing} locale={lang} />
      <BeforeAfterSection beforeAfter={dict.beforeAfter} />
      <ContactSection contact={dict.contact} newTabLabel={newTab} />
      <FaqSection faq={dict.faq} />
      <JsonLd data={homeSchema(dict.meta.description)} />
    </>
  );
}
