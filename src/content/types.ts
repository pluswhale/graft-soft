export type SectionId =
  | "studio"
  | "services"
  | "process"
  | "stages"
  | "cases"
  | "engagement"
  | "pricing"
  | "contact"
  | "faq";

export type NavItem = {
  id: SectionId;
  label: string;
  hint: string;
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

export type EngagementModel = {
  kicker: string;
  title: string;
  text: string;
  items: string[];
  fit: string;
};

export type PricingWeeks = [number, number];

export type PricingSliderNoun = { one: string; few: string; many: string };

/** Процентная доплата: от стоимости систем (интеграции) или от всего расчёта. */
export type PricingPercent = { of: "systems" | "total"; value: number; min?: number };

export type PricingOption = {
  id: string;
  name: string;
  /** Доплата в рублях; 0 или без поля — включено в стоимость. */
  price?: number;
  /** Дополнительный срок в неделях (мин–макс). */
  weeks?: PricingWeeks;
  percent?: PricingPercent;
  /** Опция сокращает общий срок (срочный запуск). */
  speedup?: boolean;
  /** Короткая подсказка под названием варианта. */
  hint?: string;
  /** Короткое имя для строки формулы (чипсы систем). */
  short?: string;
};

export type PricingSliderPricing =
  | { mode: "perUnit"; unitPriceFrom?: string; unitPrice?: number; extraDiscount?: number }
  | {
      mode: "firstPlus";
      /** Цена первой связки. */
      firstPrice: number;
      /** Сколько единиц входит в первую связку (у интеграций — 2). */
      firstUnits: number;
      /** Цена каждой следующей единицы. */
      nextPrice: number;
    };

export type PricingGroup =
  | {
      id: string;
      label: string;
      kind: "slider";
      min: number;
      max: number;
      /** Модель цены; если цены считает другая группа (unitChoice), поле не задаётся. */
      pricing?: PricingSliderPricing;
      unitNoun: PricingSliderNoun;
      /** Срок за каждую единицу сверх первой (недели мин–макс). */
      weeksPerExtra?: PricingWeeks;
      /** Значение шкалы, которое пропускается (1 у интеграций). */
      skipValue?: number;
    }
  | {
      id: string;
      label: string;
      kind: "unitChoice";
      unitNoun: PricingSliderNoun;
      /** Название единицы для заголовков («Процесс»). */
      unitLabel: string;
      options: PricingOption[];
      /** Вариант, подставляемый новым единицам. */
      defaultId?: string;
      /** Скидка на каждую единицу после первой: 0.8 = −20%. */
      extraDiscount?: number;
      /** Список выборов синхронизируется с ползунком количества. */
      syncsWithQty?: boolean;
      hint?: string;
      /** Группа раскрывается только когда услуга активна. */
      revealedWithService?: boolean;
    }
  | {
      id: string;
      label: string;
      hint?: string;
      kind: "single";
      options: PricingOption[];
      /** Вариант, выбранный по умолчанию при активации услуги. */
      defaultId?: string;
      /** true — пока клиент не выбрал вариант сам, вклад в расчёт нулевой. */
      requireSelection?: boolean;
      /** Группа раскрывается только когда услуга активна. */
      revealedWithService?: boolean;
    }
  | {
      id: string;
      label: string;
      hint?: string;
      kind: "multi";
      options: PricingOption[];
      /** Сколько первых опций группы входят бесплатно (каналы агента). */
      firstFree?: number;
      /** Раскрывающийся список (аккордеон) — чипсы систем интеграций. */
      toggleLabel?: string;
      /** Чипсы синхронизируются с ползунком количества. */
      syncsWithQty?: boolean;
      /** Группа раскрывается только когда услуга активна. */
      revealedWithService?: boolean;
    };

export type PricingTerm = {
  id: string;
  name: string;
  months: number;
  /** Скидка за период: 0.05 = −5%. */
  discount: number;
  /** Бонус, входящий в этот период. */
  bonus?: string;
};

export type PricingService = {
  id: string;
  name: string;
  /** Тип расчёта: проект (вилка бюджета и срок) или подписка (ставка в месяц). */
  kind: "project" | "subscription";
  /** Минимальная цена для карточки услуги («от …»). */
  from: number;
  unit: string;
  note: string;
  /** Что входит в стоимость — строка доверия. */
  includes?: string;
  /** Ремарка о внешних расходах (токены LLM, телефония). */
  remark?: string;
  /** Базовый срок, если он не задаётся радио-группой (недели мин–макс). */
  baseWeeks?: PricingWeeks;
  groups: PricingGroup[];
  /** Периоды договора со скидками (только для подписки). */
  terms?: PricingTerm[];
  defaultTermId?: string;
};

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
    descriptor: string;
    items: NavItem[];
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
  engagement: {
    eyebrow: string;
    title: string;
    lead: string;
    pilot: string;
    models: EngagementModel[];
    note: string;
    cta: string;
  };
  pricing: {
    eyebrow: string;
    title: string;
    lead: string;
    serviceLabel: string;
    /** Заголовок панели параметров выбранной услуги. */
    optionsLabel: string;
    services: PricingService[];
    commonLabel: string;
    /** Общие параметры проекта (контур, срочность) — только для проектных услуг. */
    commonGroups: PricingGroup[];
    /** Услуги, для которых общие параметры скрываются. */
    commonHiddenFor: string[];
    resultLabel: string;
    /** Подпись срока запуска. */
    durationLabel: string;
    weekNoun: PricingSliderNoun;
    monthNoun: PricingSliderNoun;
    /** Подписи расчёта (локализация). */
    includedLabel: string;
    includedPrefix: string;
    perMonthSuffix: string;
    savingsLabel: string;
    termLabel: string;
    /** Кнопка для тех, кто не знает параметров. */
    fallbackCta: string;
    /** Кнопка в состоянии «ничего не выбрано» (0 ₽). */
    auditCta: string;
    /** Ссылка сброса параметров услуги. */
    resetLabel: string;
    /** Кнопка для комплексных заявок (несколько услуг). */
    multiServicesCta: string;
    /** Состояние 0 ₽: подпись в панели и строка про включённое по умолчанию. */
    emptyTotalLabel: string;
    emptyDefaultsLabel: string;
    /** Блок доверия «Уже включено в любой проект». */
    includedBlock: { title: string; items: { title: string; text: string }[] };
    /** Бесплатный SLA по нижней границе расчёта (для проектных услуг). */
    freeSlaTiers: { min: number; months: number; text: string }[];
    giftLabel: string;
    giftTail: string;
    /** Ремарка при выборе параметров: цены ориентировочные. */
    approxNote: string;
    disclaimer: string;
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
    form: {
      title: string;
      trigger: string;
      triggerNote: string;
      who: string;
      whoPlaceholder: string;
      phone: string;
      phonePlaceholder: string;
      problem: string;
      problemPlaceholder: string;
      time: string;
      timePlaceholder: string;
      submit: string;
      sending: string;
      success: string;
      again: string;
      close: string;
    };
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
  };
};
