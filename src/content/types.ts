import type { AssistantErrorCode } from "@/lib/assistant-protocol";

export type SectionId =
  | "studio"
  | "agent"
  | "services"
  | "integrations"
  | "process"
  | "stages"
  | "team"
  | "security"
  | "cases"
  | "beforeafter"
  | "pricing"
  | "contact"
  | "faq";

export type NavItem = {
  id: SectionId;
  label: string;
};

export type NavGroupId = "studio" | "services" | "process" | "solutions" | "cooperation";

export type NavGroup = {
  id: NavGroupId;
  label: string;
  links: NavItem[];
};

export type FaqEntry = {
  question: string;
  answer: string;
};

export type TitledText = {
  title: string;
  text: string;
};

export type Service = TitledText & {
  tags: string[];
};

export type StatusTone = "ok" | "warn" | "info" | "muted";

export type AgentLogTag = "prompt" | "read" | "decide" | "check" | "write" | "gate";

export type ScenarioRow = {
  time: string;
  text: string;
  status: string;
  tone: StatusTone;
};

export type ScenarioState = {
  caption: string;
  rows: ScenarioRow[];
  summary: string;
};

export type CaseConcept = {
  id: string;
  industry: string;
  title: string;
  problem: string;
  solution: string[];
  systems: string[];
  expected: string[];
  validate: string[];
  scenario: {
    title: string;
    now: ScenarioState;
    after: ScenarioState;
  };
};

export type PricingStep = TitledText & {
  items: string[];
  payment: string;
  optional?: string;
};

export type TeamRoleId = "analyst" | "designer" | "developer";

export type ReaderBookItem = {
  text: string;
  tone: "minus" | "plus" | "dot";
};

export type ReaderBookPage = {
  tag: string;
  title: string;
  text: string;
  items: ReaderBookItem[];
  footnote?: string;
};

export type ProcessStep = TitledText & {
  output: string;
};

export type StageCopy = {
  title: string;
  tagline: string;
  description: string;
  duration: string;
  bullets: string[];
  deliverables: string[];
};

export type CaseStudyCopy = {
  back: string;
  caseLabel: string;
  conceptBadge: string;
  clientBadge: string;
  openDemo: string;
  watchVideo: string;
  playVideo: string;
  chapters: string;
  scrollHint: string;
  stack: string;
  services: string;
  industry: string;
  year: string;
  measured: string;
  galleryHint: string;
  close: string;
  featured: {
    eyebrow: string;
    title: string;
    cta: string;
  };
};

export type Dictionary = {
  meta: {
    title: string;
    description: string;
  };
  common: {
    skipToContent: string;
    openMenu: string;
    closeMenu: string;
    menu: string;
    primaryNav: string;
    language: string;
    home: string;
    newTab: string;
    telegram: string;
    backToTop: string;
    swipe: string;
    details: string;
    hideDetails: string;
  };
  nav: {
    items: NavItem[];
    groups: NavGroup[];
    cta: string;
  };
  caseStudy: CaseStudyCopy;
  hero: {
    title: string[];
    lead: string;
    primaryCta: string;
    secondaryCta: string;
    systemsLabel: string;
    systems: string[];
    directionsLabel: string;
    directions: (TitledText & { note: string; section: SectionId })[];
  };
  studio: {
    eyebrow: string;
    title: string;
    statement: string;
    approach: {
      label: string;
      title: string;
      text: string;
      team: string;
      teamNote: string;
      layer: string;
      layerNote: string;
      systems: string;
      systemItems: string[];
    };
    principles: TitledText[];
  };
  agentAtWork: {
    eyebrow: string;
    title: string;
    lead: string;
    promptText: string;
    governedLabel: string;
    rows: { kind: string; name: string; status: string }[];
    streamTitle: string;
    pauseLabel: string;
    playLabel: string;
    stats: { value: string; label: string }[];
    log: {
      tags: Record<AgentLogTag, string>;
      decide: string;
      check: string;
      gate: string;
      totals: Record<"read" | "write" | "check", string>;
    };
    disclaimer: string;
  };
  services: {
    eyebrow: string;
    title: string;
    lead: string;
    featured: Service & {
      flow: {
        input: string;
        steps: string[];
        output: string;
        handoff: string;
      };
    };
    items: Service[];
  };
  integrations: {
    eyebrow: string;
    title: string;
    lead: string;
    stacks: string[];
    brands: string[];
  };
  process: {
    eyebrow: string;
    title: string;
    lead: string;
    outputLabel: string;
    steps: ProcessStep[];
  };
  stages: {
    eyebrow: string;
    title: string;
    lead: string;
    workLabel: string;
    outputLabel: string;
    items: StageCopy[];
  };
  security: {
    eyebrow: string;
    title: string;
    lead: string;
    trustLink: string;
    items: { title: string; note: string }[];
    diagram: {
      label: string;
      meta: string;
      contour: string;
      contourCaption: string;
      systems: string[];
      systemsLabel: string;
      agent: string;
      agentNote: string;
      llm: string;
      llmNote: string;
      journal: string;
      journalNote: string;
      outside: string;
      outsideNote: string;
      modes: { api: string; local: string };
      zeroCalls: string;
    };
    cases: { slug: "ai-knowledge-assistant" | "cost-forge"; title: string }[];
  };
  cases: {
    eyebrow: string;
    title: string;
    lead: string;
    integrityNote: string;
    badge: string;
    labels: {
      problem: string;
      solution: string;
      systems: string;
      expected: string;
      validate: string;
      illustrative: string;
      now: string;
      after: string;
      compare: string;
      cursor: string;
    };
    items: CaseConcept[];
  };
  pricing: {
    eyebrow: string;
    title: string;
    lead: string;
    call: TitledText;
    steps: PricingStep[];
    excluded: { title: string; items: string[] };
    promise: string;
    cta: string;
  };
  team: {
    eyebrow: string;
    title: string;
    lead: string;
    pickLabel: string;
    stages: string[];
    leadRole: TitledText;
    roles: Record<TeamRoleId, TitledText>;
    notNeeded: string;
    tasks: { label: string; roles: TeamRoleId[] }[];
    example: string;
    constants: { title: string; items: string[] };
    cta: string;
  };
  beforeAfter: {
    eyebrow: string;
    title: string;
    titleHighlight: string;
    paragraphs: string[];
    resolve: string;
    resolveText: string;
    reader: {
      prev: string;
      next: string;
      page: string;
      of: string;
    };
    pages: ReaderBookPage[];
  };
  contact: {
    eyebrow: string;
    title: string;
    lead: string;
    primaryCta: string;
    secondaryCta: string;
    ctaNote: string;
    prepareTitle: string;
    prepare: string[];
  };
  faq: {
    eyebrow: string;
    title: string;
    items: FaqEntry[];
  };
  brandTouch: {
    eyebrow: string;
    lines: { text: string; answer: string }[];
    finale: string;
    stickersTitle: string;
    stickers: { label: string; href: string; external: boolean }[];
  };
  footer: {
    tagline: string;
    sections: string;
    contact: string;
    social: string;
    language: string;
    rights: string;
    privacy: string;
  };
  assistant: {
    open: string;
    title: string;
    subtitle: string;
    greeting: string;
    suggestions: string[];
    placeholder: string;
    inputLabel: string;
    send: string;
    stop: string;
    restart: string;
    close: string;
    you: string;
    thinking: string;
    answerReady: string;
    retry: string;
    notice: string;
    noticeLink: string;
    human: string;
    errors: Record<AssistantErrorCode, string>;
  };
  privacy: {
    metaTitle: string;
    metaDescription: string;
    eyebrow: string;
    title: string;
    lead: string;
    updated: string;
    sections: { title: string; paragraphs: string[]; link?: { label: string; href: string } }[];
    contactCta: string;
  };
};
