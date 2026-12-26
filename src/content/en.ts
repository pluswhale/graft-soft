import type { Dictionary } from "./types";

export const en: Dictionary = {
  meta: {
    title: "Graftsoft — AI automation and software engineering for business",
    description:
      "Graftsoft is an AI automation and software engineering studio. We find manual work that can be removed and build AI agents and integrations into the systems you already use.",
  },
  common: {
    skipToContent: "Skip to content",
    openMenu: "Open menu",
    closeMenu: "Close menu",
    menu: "Menu",
    primaryNav: "Main navigation",
    language: "Site language",
    home: "Graftsoft — home",
    newTab: "opens in a new tab",
    telegram: "Message us on Telegram",
    backToTop: "Back to top",
    swipe: "Swipe",
    details: "Solution details",
    hideDetails: "Hide details",
  },
  nav: {
    items: [
      { id: "studio", label: "Studio" },
      { id: "services", label: "Services" },
      { id: "process", label: "How we work" },
      { id: "stages", label: "Stages" },
      { id: "team", label: "Team" },
      { id: "cases", label: "Solution concepts" },
      { id: "pricing", label: "Pricing" },
      { id: "contact", label: "Contact" },
      { id: "faq", label: "Questions" },
    ],
    groups: [
      {
        id: "studio",
        label: "Studio",
        links: [
          { id: "studio", label: "Our approach" },
          { id: "agent", label: "Agent at work" },
          { id: "team", label: "Team" },
        ],
      },
      {
        id: "services",
        label: "Services",
        links: [
          { id: "services", label: "What we build" },
          { id: "integrations", label: "Integrations" },
        ],
      },
      {
        id: "process",
        label: "Process",
        links: [
          { id: "process", label: "How we work" },
          { id: "stages", label: "Stages" },
          { id: "security", label: "Security" },
        ],
      },
      {
        id: "solutions",
        label: "Solutions",
        links: [
          { id: "cases", label: "Solution concepts" },
          { id: "beforeafter", label: "Before and after" },
        ],
      },
      {
        id: "cooperation",
        label: "Work with us",
        links: [
          { id: "pricing", label: "Pricing" },
          { id: "contact", label: "Contact" },
          { id: "faq", label: "Questions" },
        ],
      },
    ],
    cta: "Discuss a project",
  },
  caseStudy: {
    back: "All solution concepts",
    caseLabel: "Case",
    conceptBadge: "Concept · R&D",
    clientBadge: "Client project",
    openDemo: "Open live demo",
    watchVideo: "Watch the video",
    playVideo: "Play the demo video",
    chapters: "On this page",
    scrollHint: "Scroll",
    stack: "Technologies",
    services: "Services",
    industry: "Industry",
    year: "Year",
    measured: "Measured on the demo",
    galleryHint: "Open full size",
    close: "Close",
    featured: {
      eyebrow: "Featured case",
      title: "A working prototype you can try",
      cta: "Read the case",
    },
  },
  hero: {
    title: ["We automate processes.", "We free up time.", "We cut costs."],
    lead: "We build AI into your processes: requests are handled at once, data reaches the right systems on its own, and your team focuses on what matters.",
    primaryCta: "Contact us",
    secondaryCta: "See case studies",
    systemsLabel: "We work with what you already have",
    systems: ["CRM", "1C", "Telephony", "Messengers", "Email and PDF", "Spreadsheets"],
    map: {
      label:
        "Capability map: AI automation connects AI agents, integrations, engineering, and data and reports into one loop",
      eyebrow: "Capability map",
      hint: "Click a direction to see what we do and what it gives you",
      panel: {
        hub: "Center",
        pillar: "Direction",
        leaf: "Capability",
        metric: "What it gives you",
        cta: "Discuss a project",
        close: "Close",
      },
      empty: {
        title: "Pick a direction",
        description: "Click a node on the map or choose a direction below.",
      },
      nodes: {
        root: {
          title: "AI automation",
          subtitle: "pick a direction",
          description:
            "One loop instead of scattered tools: agents take requests, integrations move the data, reports show what is happening.",
          bullets: [
            "Runs on top of your systems",
            "Starts with one process",
            "Your team keeps its usual tools",
          ],
          metric: "The first process is already in pilot",
        },
        agents: {
          title: "AI agents",
          subtitle: "customers · support · sales",
          description:
            "They answer customers and staff, understand intent, and carry it through to an action: a booking, a deal or a task.",
          bullets: [
            "Messengers and calls, every day",
            "Qualification and booking",
            "Hand-off when unsure",
          ],
          metric: "A reply in the first minute",
        },
        integrations: {
          title: "Integrations",
          subtitle: "CRM · 1C · API",
          description:
            "We connect the systems your team already uses, so data is neither lost nor re-keyed by hand.",
          bullets: ["CRM, 1C and telephony", "Email, PDF and messengers", "APIs and webhooks"],
          metric: "One request, one path",
        },
        engineering: {
          title: "Engineering",
          subtitle: "services · interfaces",
          description:
            "We build services and interfaces for the job when off-the-shelf tools fall short. The code and docs stay with you.",
          bullets: ["Backend and APIs", "Web interfaces and portals", "Code and documentation handover"],
          metric: "A solution shaped around the process",
        },
        data: {
          title: "Data",
          subtitle: "reports · dashboards",
          description:
            "We pull data from every system into one clear picture, so leadership sees sales and operations without building spreadsheets by hand.",
          bullets: ["Sales and operations dashboards", "Automated reports", "Monitoring and alerts"],
          metric: "Numbers at hand, not on Friday",
        },
      },
    },
  },
  studio: {
    eyebrow: "01 — Studio",
    title: "We don't sell AI for the sake of AI.",
    statement:
      "We are engineers who love working with AI. We find where a business loses time and money on manual work — and remove it.",
    approach: {
      label: "Our approach",
      title: "We don't replace what works",
      text: "Automation connects to the systems you already use. Your team keeps working in familiar tools, and the routine goes to the system.",
      team: "Your team",
      teamNote: "works as before",
      layer: "Automation layer",
      layerNote: "AI agents and integrations",
      systems: "Your systems",
      systemItems: ["CRM", "1C", "Telegram", "Telephony"],
    },
    principles: [
      { title: "Curious about AI", text: "We test models and tools in practice before we offer them." },
      { title: "Engineering first", text: "Software, integrations and data — the base AI needs to work." },
      { title: "Step by step", text: "We start with one process and a clear metric." },
      { title: "Value first", text: "We say so honestly when automation won't pay off." },
    ],
  },
  agentAtWork: {
    eyebrow: "Agent at work",
    title: "From a prompt to a working pipeline",
    lead: "Describe the task in plain words; the agent assembles the process from ready-made blocks: app, integrations, reporting. Every step is governed and logged.",
    promptApp: "Prompt",
    promptText:
      "Build a pipeline: leads from email and Telegram flow into the CRM, the agent qualifies them and books slots. End-of-day report lands in a spreadsheet.",
    governedLabel: "Governed",
    rows: [
      { kind: "Agent", name: "Lead qualification", status: "live" },
      { kind: "Integration", name: "Email & Telegram → CRM", status: "live" },
      { kind: "Report", name: "Daily lead summary", status: "live" },
      { kind: "Tool", name: "CRM + sheets + calendar", status: "connected" },
    ],
    streamTitle: "Agent run log",
    pauseLabel: "Pause",
    playLabel: "Resume",
    stats: [
      { value: "1st minute", label: "reply to a lead after it arrives" },
      { value: "24/7", label: "the agent never takes a day off" },
      { value: "0", label: "manual data transfers" },
    ],
    disclaimer: "Illustrative scenario. We measure the real effect on your process during the audit.",
  },
  services: {
    eyebrow: "02 — Services",
    title: "What we build",
    lead: "Most projects combine several of these.",
    featured: {
      title: "AI agents and assistants",
      text: "They don't just answer — they act: book customers, create deals and assign tasks. Complex cases go to a person.",
      tags: ["Messengers", "Voice", "CRM"],
      flow: {
        input: "Customer message",
        steps: ["Understand the request", "Find the answer", "Record it in the CRM"],
        output: "Task for a manager",
        handoff: "Not sure — hands over to a person",
      },
    },
    items: [
      {
        title: "Workflow automation",
        text: "Documents, data transfer, standard replies and proposals — without manual work.",
        tags: ["Documents", "Email"],
      },
      {
        title: "Systems integration",
        text: "We connect your CRM, 1C, telephony and messengers so data doesn't get lost.",
        tags: ["API", "1C", "amoCRM"],
      },
      {
        title: "Custom software",
        text: "Services built for the task when ready-made tools fall short. The code stays with you.",
        tags: ["Backend", "Web"],
      },
      {
        title: "Dashboards and reports",
        text: "Managers see sales and operations without building spreadsheets by hand.",
        tags: ["Reports", "Analytics"],
      },
      {
        title: "Growth and support",
        text: "We monitor the solutions and add new processes over time.",
        tags: ["Monitoring", "Improvements"],
      },
    ],
  },
  integrations: {
    eyebrow: "Integrations",
    title: "We work in the tools you already use",
    lead: "CRM, ERP, messengers, email, sheets and calendar — agents and automations live in your environment. For anything non-standard we write API integrations and webhooks.",
    stacks: ["React", "Next.js", "TypeScript", "Node.js", "NestJS", "Prisma", "Python", "PostgreSQL", "Docker", "Tailwind CSS", "GitHub", "Vercel"],
    brands: ["Google", "OpenAI", "Telegram", "Slack", "Notion", "Jira", "WhatsApp", "Gmail", "Stripe", "Shopify", "SAP", "Airtable"],
  },
  process: {
    eyebrow: "03 — How we work",
    title: "Five steps to a working system",
    lead: "Each step ends with a clear result. You decide whether to continue.",
    outputLabel: "Result",
    steps: [
      { title: "Introduction", text: "We discuss goals, challenges and constraints.", output: "A clear task" },
      { title: "Process audit", text: "We find where time and money are lost.", output: "Workflow map" },
      { title: "Prioritization", text: "We assess impact, risk and cost.", output: "Plan and estimate" },
      { title: "Build and integrate", text: "We build, test and fit it into your team's work.", output: "A working solution" },
      { title: "Launch and growth", text: "We monitor and improve the system.", output: "Support" },
    ],
  },
  stages: {
    eyebrow: "04 — Stages",
    title: "Six stages. One operating system for growth.",
    lead: "An interactive timeline of how an engagement runs. The stage times are for a full project. A pilot with one process usually takes 2–4 weeks.",
    stageLabel: "Stage",
    statusOverview: "stages · overview",
    hint: "Click a stage to expand · click again to collapse",
    items: [
      {
        title: "Discover",
        tagline: "Map the terrain before moving.",
        description:
          "Every engagement starts with evidence, not opinions. We interview stakeholders, audit your current digital presence and study the competitive landscape — then distill everything into a single, sharp problem statement.",
        bullets: [
          "Stakeholder & customer interviews",
          "Market and competitor research",
          "Technical and SEO audit",
          "Success metrics definition",
        ],
        deliverables: ["Insight report", "Project brief", "KPI tree"],
        duration: "1–2 weeks",
        mediaAlt: "Team mapping research notes on a wall",
      },
      {
        title: "Strategy",
        tagline: "Plot the fastest route to results.",
        description:
          "Research becomes a plan. We define the information architecture, prioritise the feature set by impact versus effort, and agree on a roadmap and budget that can be measured sprint by sprint.",
        bullets: [
          "Information architecture",
          "Content and channel strategy",
          "Feature prioritisation (impact / effort)",
          "Roadmap, budget and KPIs",
        ],
        deliverables: ["Sitemap & user flows", "Prioritised roadmap", "Content plan"],
        duration: "1–2 weeks",
        mediaAlt: "Strategic roadmap illustration",
      },
      {
        title: "Design",
        tagline: "Shape an experience people remember.",
        description:
          "We design systems, not screens. Art direction, a token-based design system and motion studies come together into high-fidelity prototypes you can click through before a single line of code is written.",
        bullets: [
          "Moodboards and art direction",
          "Scalable, token-based design system",
          "High-fidelity UI design",
          "Motion and interaction prototypes",
        ],
        deliverables: ["Design system", "Clickable prototype", "Developer handoff package"],
        duration: "2–3 weeks",
        mediaAlt: "Designer refining a dark-mode interface",
      },
      {
        title: "Build",
        tagline: "Engineer a product, not a prototype.",
        description:
          "Strict TypeScript on both ends: React on the client, NestJS on the server. Work ships in weekly increments behind feature flags, with automated tests and performance budgets enforced in CI from day one.",
        bullets: [
          "Component-driven React build",
          "NestJS API and third-party integrations",
          "Automated testing in CI",
          "Performance budgets enforced",
        ],
        deliverables: ["Staging environment", "Source repository", "Weekly sprint demos"],
        duration: "3–6 weeks",
        mediaAlt: "Code being written",
      },
      {
        title: "Launch",
        tagline: "Ship it. Watch it work.",
        description:
          "Release day is boring by design. Cross-device QA, analytics wiring, SEO checks and a zero-downtime deploy — followed by a hypercare window where we monitor real users and fix what the data surfaces.",
        bullets: [
          "Cross-device and accessibility QA",
          "Analytics and event tracking wired",
          "SEO and Core Web Vitals pass",
          "Zero-downtime production deploy",
        ],
        deliverables: ["Production release", "Analytics dashboard", "Operations runbook"],
        duration: "1 week",
        mediaAlt: "Launch monitoring dashboard",
      },
      {
        title: "Evolve",
        tagline: "Compound the gains.",
        description:
          "Post-launch, we run a continuous growth loop: experiments, content, SEO and UX improvements measured against the KPI tree we set in Discover — so the product keeps climbing after the confetti settles.",
        bullets: [
          "Continuous A/B experiments",
          "Content and SEO iterations",
          "Monthly performance reviews",
          "Ongoing support and monitoring",
        ],
        deliverables: ["Growth report", "Experiment backlog", "Roadmap iteration"],
        duration: "Ongoing",
        mediaAlt: "Upward trending metrics",
      },
    ],
  },
  team: {
    eyebrow: "05 — Team",
    title: "One lead engineer. A team that fits the task.",
    lead: "You don't have to hire a department for one project. Specialists join when the work needs them.",
    pickLabel: "Pick a task:",
    stages: ["First talk", "Process review", "Development", "Launch", "Support"],
    leadRole: {
      title: "Forward deployed engineer",
      text: "Your main technical partner: learns how your business works, builds the solution and answers for it.",
    },
    roles: {
      analyst: { title: "Analyst", text: "Rules and requirements" },
      designer: { title: "Designer", text: "User flows and interface" },
      developer: { title: "AI-first developers", text: "Services, integrations, agents" },
    },
    notNeeded: "Not needed for this task",
    tasks: [
      { label: "Connect a CRM and an ERP", roles: ["developer"] },
      { label: "AI agent for requests", roles: ["analyst", "developer"] },
      { label: "Internal tool", roles: ["analyst", "designer", "developer"] },
    ],
    example: "These are examples, not fixed packages. We define the exact team after the audit.",
    constants: {
      title: "What stays the same",
      items: [
        "The lead engineer knows your process and the solution.",
        "The code and docs are yours.",
        "We agree on the team and scope before work starts.",
      ],
    },
    cta: "Discuss your task",
  },
  security: {
    eyebrow: "Security",
    title: "Your data stays inside your perimeter",
    lead: "We build on top of your existing systems with no intermediate databases. Services connect directly, and the model only receives the minimum context needed for the current step.",
    trustLink: "Discuss security requirements",
    items: [
      {
        title: "NDA before kickoff",
        note: "Signed before any files are shared. We scope and prototype on anonymized samples, connecting live data only once approvals are in place.",
        accent: "primary",
      },
      {
        title: "Role-based access (RBAC)",
        note: "Least-privilege access per workflow. Permissions are enforced before retrieval, and every action is logged.",
        accent: "violet",
      },
      {
        title: "Local or direct-API LLMs",
        note: "Deploy on-premise on your servers or connect to cloud APIs directly — no data retained on the provider's side.",
        accent: "mint",
      },
      {
        title: "No duplicate databases",
        note: "The agent queries your systems directly without copying personal data elsewhere. Compliant with GDPR and local data laws.",
        accent: "sky",
      },
    ],
    diagram: {
      label: "Deployment",
      meta: "agreed before kickoff",
      contour: "Your perimeter",
      contourCaption: "direct exchange between your systems",
      systems: ["CRM", "ERP", "Databases", "Email"],
      systemsLabel: "Your systems",
      agent: "AI agent",
      agentNote: "roles, rules, and workflow boundaries",
      llm: "LLM",
      llmNote: "on-premise or direct API",
      journal: "Action log",
      journalNote: "audit trail for every step",
      outside: "External API",
      outsideNote: "Transit only: data is processed and never stored externally.",
      outsideBanned: "intermediate DBs",
      caseTag: "Case",
      modes: { api: "Direct API", local: "On-premise" },
      localBadge: "on-premise",
      zeroCalls: "0 external calls",
      transitNote: "transit · round trip",
      rbacOk: "RBAC: OK",
      stepContext: "only step context",
      runLabel: "Run request",
      logIdle: "awaiting request…",
    },
    cases: [
      { slug: "ai-knowledge-assistant", title: "Access checks before retrieval" },
      { slug: "cost-forge", title: "Model proposes, backend verifies" },
    ],
    facts: [
      { key: "Data storage", value: "your servers and clouds only" },
      { key: "External storage", value: "none, direct transit" },
      { key: "Auditability", value: "full log of every step" },
    ],
    archLink: "Request architecture overview",
  },
  cases: {
    eyebrow: "06 — Solution concepts",
    title: "How it could work for you",
    lead: "Common automation scenarios we are working through.",
    integrityNote: "These are concepts, not project reports. The effect is a hypothesis we test on your data.",
    badge: "Automation concept",
    labels: {
      problem: "Problem",
      solution: "What we automate",
      systems: "Systems",
      expected: "Expected effect — hypothesis",
      validate: "What we check first",
      illustrative: "Example scenario",
      now: "Today",
      after: "With automation",
      compare: "Compare states",
      cursor: "Compare",
    },
    items: [
    ],
  },
  pricing: {
    eyebrow: "07 — Pricing",
    title: "Start with one process",
    lead: "Scope first. Then a fixed price. You pay for one stage at a time and decide whether to continue.",
    call: { title: "A call comes first", text: "It is free. We find out if the task is a fit and where to start." },
    steps: [
      {
        title: "Audit",
        text: "We study the process and show what is worth automating.",
        items: ["Process map and priorities", "Scope and estimate", "The documents are yours to keep"],
        payment: "Fixed price, credited toward the project",
      },
      {
        title: "Launch",
        text: "We bring one process into daily use.",
        items: ["Development and integrations", "Testing on your data", "Team training", "Handover of code and docs"],
        payment: "Fixed price after the audit",
      },
      {
        title: "Growth",
        text: "We support the system or add new processes when they pay off.",
        items: ["Monitoring and bug fixes", "Small changes", "New processes, one by one", "Reports on what the system did"],
        payment: "Monthly payment",
        optional: "Optional",
      },
    ],
    excluded: {
      title: "What the price does not include",
      items: [
        "Model tokens, hosting and licenses: you pay the providers directly.",
        "New scenarios outside the agreed scope: we estimate them separately.",
        "Large cleanup or migration of old data.",
        "Large new systems during Growth: these are separate projects.",
      ],
    },
    promise: "We agree on scope changes before any work starts. The code and docs are yours.",
    cta: "Discuss your task",
  },
  beforeAfter: {
    eyebrow: "Before and after",
    title: "We retire “gray”",
    titleHighlight: "processes",
    paragraphs: [
      "Even in small companies part of the work lives outside real systems: in spreadsheet copies, email threads and chats. People patched the process as best they could — and now hold it together with attention and memory.",
      "The result: lost leads, duplicates and approvals that drag on for days in messengers.",
    ],
    resolve: "We fix this",
    resolveText:
      "by bringing every data source together and automating the routine — extending your existing IT landscape instead of replacing it.",
    reader: {
      prev: "Previous page",
      next: "Next page",
      page: "Page",
      of: "of",
      swipeHint: "Flip the pages",
    },
    pages: [
      {
        tag: "Before",
        title: "Processes outside your systems",
        text: "Work lives in personal files and chat threads — held together by people's attention.",
        items: [
          { text: "Copies of Excel files", tone: "minus" },
          { text: "Requests and history lost in email", tone: "minus" },
          { text: "Chaos in shared folders", tone: "minus" },
          { text: "Approvals buried in chats", tone: "minus" },
        ],
      },
      {
        tag: "After",
        title: "Managed processes",
        text: "All data in the systems of record, routine steps handled by automation.",
        items: [
          { text: "Shared sheets and CRM instead of copies", tone: "plus" },
          { text: "Everything in a single system", tone: "plus" },
          { text: "Files inside deal cards", tone: "plus" },
          { text: "Approvals that follow a route", tone: "plus" },
        ],
      },
      {
        tag: "Clinics and salons",
        title: "An AI receptionist that misses no request",
        text: "Calls and messages never get lost: the agent answers, hard cases go to a human.",
        items: [
          { text: "Answers calls and messages 24/7", tone: "plus" },
          { text: "Books the client into your scheduling system", tone: "dot" },
          { text: "Sends visit reminders", tone: "dot" },
          { text: "Hands complex cases to a human", tone: "dot" },
        ],
        footnote: "Systems: telephony, messengers, YCLIENTS or a medical CRM.",
      },
      {
        tag: "Wholesale and distribution",
        title: "Orders from email and messengers — straight into ERP",
        text: "The manager reviews the order instead of retyping it.",
        items: [
          { text: "The AI reads the order from an email or chat", tone: "plus" },
          { text: "Finds the items in your product catalogue", tone: "dot" },
          { text: "Creates a draft order for review", tone: "dot" },
        ],
        footnote: "Systems: email, messengers, ERP / 1C.",
      },
      {
        tag: "Sales teams",
        title: "Every call under control",
        text: "The manager sees the full picture of conversations, not a sample.",
        items: [
          { text: "Transcription of every call", tone: "plus" },
          { text: "Checks against the sales script", tone: "dot" },
          { text: "Fills in the CRM deal", tone: "dot" },
          { text: "Morning report for the manager", tone: "dot" },
        ],
        footnote: "Systems: telephony, amoCRM or Bitrix24, Telegram.",
      },
      {
        tag: "B2B / SaaS",
        title: "AI knowledge assistant",
        text: "Answers for clients and staff, with links to the source documents.",
        items: [
          { text: "Answers from your internal documents", tone: "plus" },
          { text: "Shows the source behind every answer", tone: "dot" },
          { text: "No made-up answers: no data — goes to a human", tone: "dot" },
        ],
      },
      {
        tag: "Personal finance",
        title: "COST//FORGE: an expense tracker with an AI assistant",
        text: "Snap a receipt — the assistant files every purchase into categories.",
        items: [
          { text: "Expenses land in the tracker from a single photo", tone: "plus" },
          { text: "Subscriptions and expiry dates stay tracked", tone: "dot" },
          { text: "Ask about your spending in plain messages", tone: "dot" },
        ],
      },
    ],
    base: {
      title: "Corporate systems of record",
      text: "ERP, CRM and the rest — we don't replace them, we complete the pipeline around them.",
    },
  },
  contact: {
    eyebrow: "08 — Contact",
    title: "Show us how your business works. We'll find what to improve.",
    lead: "Tell us about your company and processes. If automation will help, we'll suggest a next step. If not, we'll say so.",
    primaryCta: "Book a call",
    secondaryCta: "Message us on Telegram",
    ctaNote: "We schedule calls on Telegram — send us a time that suits you.",
    prepareTitle: "What we'll discuss",
    prepare: ["Your customer's path from request to payment", "The systems you use", "Where the most routine work is"],
  },
  faq: {
    eyebrow: "09 — Questions",
    title: "What you might be wondering",
    items: [
      {
        question: "What if an AI agent makes a mistake or damages live data?",
        answer:
          "Every agent operates within strict boundaries: an allowlist of actions, backend code validation, and role-based access (RBAC). High-impact actions — refunds, discounts, record deletions — always require human approval. We test workflows on staging data before go-live, and every step is logged.",
      },
      {
        question: "We don't have a formal spec or clean SOPs — where do we start?",
        answer:
          "No spec is needed upfront. During the audit, we walk through real tickets and documents, capture your rules, and write the technical spec ourselves. The audit is paid, and its price is credited toward the project. If your guidelines live across chats and spreadsheets, we help structure them.",
      },
      {
        question: "What if we run legacy ERP, custom software, or spreadsheets?",
        answer:
          "We integrate via APIs, webhooks, direct database sync, or file exchanges. When no open API exists, we build a dedicated integration layer around your stack — you don't have to replace existing tools or retrain your team.",
      },
      {
        question: "How long does launch take and when do we see the first result?",
        answer:
          "A pilot workflow or first AI agent typically goes live in 2–4 weeks: audit, prototype on sample data, integration, and rollout. Instead of building in the dark for six months, we launch the highest-ROI step first and expand from there.",
      },
      {
        question: "Are there ongoing costs beyond development — tokens, servers, licenses?",
        answer:
          "We charge no hidden platform fees, and development is quoted per milestone after the audit. Once live, you pay providers directly for actual LLM token usage and cloud hosting (unless deployed on-premise) — typically $30–$150/month for standard workloads.",
      },
      {
        question: "Who owns the code, and are we locked in to working with you?",
        answer:
          "Full ownership of the code, workflows, prompts, and integration layer transfers to you under contract. You get the repository, documentation, and runbooks — zero vendor lock-in, so your internal IT team can take over at any time.",
      },
      {
        question: "How is an AI agent different from a button-based chatbot?",
        answer:
          "A chatbot follows a rigid script and breaks on unexpected input. An agent reads free-form messages and attachments, pulls the right policy from your knowledge base, checks your CRM/ERP, and completes the task — creating a deal, booking a slot, or escalating with a clean summary.",
      },
      {
        question: "What happens after launch — who maintains the system?",
        answer:
          "Every project includes an initial SLA period with monitoring, bug fixes, and team guides. Business rules live in configuration so they can be adjusted without rewriting code. After the starter period, you can extend SLA for ongoing development or run it in-house.",
      },
    ],
  },
  brandTouch: {
    eyebrow: "Company slogan",
    accentWord: "No more",
    lines: [
      { text: "No more repetitive tasks — agents handle them.", strong: true },
      { text: "No more data gaps — systems connect directly.", strong: true },
      { text: "No more blind decisions — metrics update themselves.", strong: true },
      { text: "Automation creates time, time creates opportunity.", strong: false },
    ],
    stickersTitle: "Quick navigation around the studio",
    stickers: [
      { label: "Telegram", href: "https://t.me/pluswhale", external: true },
      { label: "Services", href: "#services", external: false },
      { label: "Integrations", href: "#integrations", external: false },
      { label: "Before / after", href: "#beforeafter", external: false },
      { label: "Cases", href: "#cases", external: false },
      { label: "Team", href: "#team", external: false },
      { label: "Pricing", href: "#pricing", external: false },
      { label: "Manifesto", href: "#manifesto", external: false },
      { label: "Security", href: "#security", external: false },
    ],
  },
  footer: {
    tagline: "AI automation and software engineering studio",
    sections: "Sections",
    contact: "Contact",
    social: "Socials",
    language: "Language",
    rights: "© Graftsoft",
    privacy: "Privacy",
  },
  assistant: {
    open: "Ask AI",
    title: "Graftsoft assistant",
    subtitle: "AI that answers from this site",
    greeting: "Ask about the studio or describe your task",
    suggestions: [
      "How much does it cost to work with you?",
      "Where do we start without a spec?",
      "What can be automated in a sales team?",
      "Where will our data be stored?",
    ],
    placeholder: "Your question",
    inputLabel: "Question for the assistant",
    send: "Send",
    stop: "Stop the answer",
    restart: "Start again",
    close: "Close the chat",
    you: "You",
    thinking: "Looking for the answer",
    answerReady: "The answer is ready",
    retry: "Try again",
    notice: "AI can make mistakes. Do not send personal data or secrets.",
    noticeLink: "Where the text goes",
    human: "Ask a person",
    errors: {
      bad_request: "We could not read the question. Please make it shorter.",
      too_many_requests: "You have sent many questions in a row. Wait a little or message us in Telegram.",
      capacity: "There are many questions right now. Try again in a minute or message us in Telegram.",
      upstream: "The answer did not arrive. Try again or message us in Telegram.",
    },
  },
  privacy: {
    metaTitle: "Privacy | Graftsoft",
    metaDescription: "What data the Graftsoft website processes, where the text from the AI chat goes, and how to contact us.",
    eyebrow: "Privacy",
    title: "What this site knows about you",
    lead: "Almost nothing. The site has no analytics, ads, accounts or forms. Below is what is still processed, and why.",
    updated: "Updated on 26 December 2026",
    sections: [
      {
        title: "Cookies and analytics",
        paragraphs: [
          "The site does not set cookies, does not write to your browser storage and does not load trackers. That is why there is no consent banner. If we add analytics, we will ask you first.",
        ],
      },
      {
        title: "AI chat",
        paragraphs: [
          "When you send a question, it goes with the latest messages of this conversation through our server to the Adaption service. A model there prepares the answer.",
          "We do not save the conversation. We send each request to Adaption with the setting “do not store the response”. In all other respects the service follows its own policy. The conversation stays only on the open page and disappears when you close or reload it.",
          "Do not send names, phone numbers, documents, passwords or trade secrets to the chat. It does not need them to answer.",
        ],
        link: { label: "Adaption privacy policy", href: "https://adaptionlabs.ai/privacy-policy" },
      },
      {
        title: "Technical data",
        paragraphs: [
          "The site runs on Vercel. Like any hosting, it receives your IP address, the page address and browser details to show the site and protect it from attacks.",
          "The chat uses the IP address to limit the number of questions. It is kept in server memory and does not go to a database: the site does not have one.",
        ],
        link: { label: "Vercel privacy policy", href: "https://vercel.com/legal/privacy-policy" },
      },
      {
        title: "Telegram and external links",
        paragraphs: [
          "When you message us in Telegram, we see your profile and messages and use them to reply and discuss the project. Telegram itself, social networks and the demo apps from our cases follow their own rules.",
        ],
      },
      {
        title: "Your requests",
        paragraphs: [
          "You can ask what data we have about you, and ask us to correct or delete it. Message us in Telegram.",
        ],
      },
    ],
    contactCta: "Message us in Telegram",
  },
};
