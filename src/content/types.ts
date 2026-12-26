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

export type AccentToken = "primary" | "violet" | "mint" | "amber" | "sky" | "rose";

export type MindmapVariant = "root" | "pillar" | "leaf";

export type MindmapSide = "top" | "right" | "bottom" | "left";

export type MindmapNodeCopy = {
  title: string;
  subtitle?: string;
  description: string;
  bullets: string[];
  metric?: string;
};

export type MindmapNodeBase = {
  id: string;
  position: { x: number; y: number };
  variant: MindmapVariant;
  accent: AccentToken;
  icon: string;
};

export type MindmapNode = MindmapNodeBase & {
  content: MindmapNodeCopy;
};

export type MindmapEdge = {
  id: string;
  source: string;
  target: string;
  sourceHandle: MindmapSide;
  targetHandle: MindmapSide;
};

export type MindmapCopy = {
  label: string;
  eyebrow: string;
  hint: string;
  panel: {
    hub: string;
    pillar: string;
    leaf: string;
    metric: string;
    cta: string;
    close: string;
  };
  empty: {
    title: string;
    description: string;
  };
  nodes: Record<string, MindmapNodeCopy>;
};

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

export type StageMedia = {
  url?: string;
  gradientFrom: string;
  gradientTo: string;
};

export type StageStructure = {
  id: string;
  index: number;
  accent: AccentToken;
  icon: string;
  media: StageMedia | null;
};

export type StageCopy = {
  title: string;
  tagline: string;
  description: string;
  duration: string;
  bullets: string[];
  deliverables: string[];
  mediaAlt: string;
};

export type Stage = StageStructure & Omit<StageCopy, "mediaAlt"> & { media: (StageMedia & { alt: string }) | null };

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
    map: MindmapCopy;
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
    promptApp: string;
    promptText: string;
    governedLabel: string;
    rows: { kind: string; name: string; status: string }[];
    streamTitle: string;
    pauseLabel: string;
    playLabel: string;
    stats: { value: string; label: string }[];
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
    stageLabel: string;
    statusOverview: string;
    hint: string;
    items: StageCopy[];
  };
  security: {
    eyebrow: string;
    title: string;
    lead: string;
    trustLink: string;
    items: { title: string; note: string; accent: AccentToken }[];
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
      outsideBanned: string;
      caseTag: string;
      modes: { api: string; local: string };
      localBadge: string;
      zeroCalls: string;
      transitNote: string;
      rbacOk: string;
      stepContext: string;
      runLabel: string;
      logIdle: string;
    };
    cases: { slug: "ai-knowledge-assistant" | "cost-forge"; title: string }[];
    facts: { key: string; value: string }[];
    archLink: string;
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
      swipeHint: string;
    };
    pages: ReaderBookPage[];
    base: {
      title: string;
      text: string;
    };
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
    accentWord: string;
    lines: { text: string; strong: boolean }[];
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
