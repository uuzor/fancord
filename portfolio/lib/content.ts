export type Project = {
  slug: string;
  title: string;
  word: string;
  year: string;
  category: "Product" | "Open source" | "Experiment";
  description: string;
  longDescription: string;
  tags: string[];
  facts: { label: string; value: string }[];
  likes: number;
  accent: string;
  href?: string;
};

export type Role = {
  company: string;
  title: string;
  period: string;
  location: string;
  bullets: string[];
};

export type Education = {
  school: string;
  degree: string;
  period: string;
  note: string;
};

export const site = {
  name: "Alex Rivera",
  initials: "AR",
  role: "Design Engineer",
  email: "hello@alexrivera.dev",
  location: "Lisbon, Portugal",
  timezone: "Europe/Lisbon",
  availability: "Available for select projects",
  tagline: "I build interfaces that feel as good as they look.",
  intro:
    "I sit between design and engineering: shaping the system, then shipping the product. For the last nine years I have helped small teams turn ambitious ideas into calm, fast, accessible software.",
  statuses: [
    "Polishing a design system",
    "Shipping to production",
    "Writing about interface craft",
    "Reading the browser specs",
  ],
  roles: ["Design Engineer", "Product Builder", "Systems Thinker", "Interface Craftsperson"],
  socials: [
    { label: "GitHub", href: "https://github.com", icon: "github" as const },
    { label: "LinkedIn", href: "https://linkedin.com", icon: "linkedin" as const },
    { label: "X / Twitter", href: "https://x.com", icon: "x" as const },
    { label: "Email", href: "mailto:hello@alexrivera.dev", icon: "mail" as const },
  ],
  stats: {
    years: 9,
    projects: 48,
    stars: 2847,
    talks: 12,
  },
};

export const projects: Project[] = [
  {
    slug: "quo",
    title: "Quo",
    word: "Quo",
    year: "2025",
    category: "Product",
    description:
      "A focused web product for teams that want less surface area and more signal. Designed and built end to end.",
    longDescription:
      "Quo is a production web product built from the first system map to the shipped interface. I worked across product design and front-end architecture: shaping the core flows, building the component layer, and keeping the interface fast, quiet, and legible as the product grew.",
    tags: ["Next.js", "TypeScript", "Product"],
    facts: [
      { label: "Role", value: "Design + build" },
      { label: "Surface", value: "Web app" },
      { label: "Status", value: "Live" },
    ],
    likes: 184,
    accent: "#ff5c35",
  },
  {
    slug: "aevum-pay",
    title: "Aevum Pay",
    word: "Aevum",
    year: "2026",
    category: "Product",
    description:
      "A stablecoin cross-border payment app for people and their agents. Send by @handle, invoice with x402, and keep agent spend inside on-chain caps.",
    longDescription:
      "Aevum Pay is a mobile-first wallet for USD-stable money on QDay Aevum. I designed and built the payment surface: @handle resolution with a re-check at confirmation, one-signature x402 invoices, a real SessionVault savings balance, and agent budgets with per-payment, daily, lifetime, expiry, and recipient limits. Agents spend inside the fence; the human wallet keeps custody.",
    tags: ["Next.js", "wagmi", "Solidity", "x402"],
    facts: [
      { label: "Role", value: "Design + front-end" },
      { label: "Network", value: "QDay Aevum" },
      { label: "Model", value: "Stablecoin + agents" },
    ],
    likes: 231,
    accent: "#1d3bff",
    href: "https://aevum-pay-kappa.vercel.app",
  },
  {
    slug: "somela",
    title: "Somela",
    word: "Somela",
    year: "2026",
    category: "Experiment",
    description:
      "A conversational commerce lens that turns a Shopify catalog into a visual, queryable shopping surface.",
    longDescription:
      "Somela explores a calmer way to shop: describe what you want, see the catalog resolve around it, and move from discovery to checkout without a wall of filters. I designed the discovery loop and built the catalog query, visual search, and storefront surfaces.",
    tags: ["React", "Shopify", "Vector search", "Vite"],
    facts: [
      { label: "Role", value: "Design + build" },
      { label: "Catalog", value: "Shopify" },
      { label: "Surface", value: "Commerce discovery" },
    ],
    likes: 96,
    accent: "#0f8a4b",
    href: "https://opencommercelens-seven.vercel.app",
  },
  {
    slug: "encore",
    title: "Encore",
    word: "Encore",
    year: "2026",
    category: "Product",
    description:
      "A fan network on Concordium: verified fan clubs, fair ticket resale, and agent-ready commerce built on zero-knowledge identity.",
    longDescription:
      "Encore is a fan network where clubs verify fans with Concordium ID, sell tickets with controlled resale, and reward participation without exposing personal data. I worked across the product, the Concordium contracts, the identity backend, and the x402 and MCP surfaces that let agents verify, buy, and audit.",
    tags: ["Concordium", "Rust", "TypeScript", "x402"],
    facts: [
      { label: "Role", value: "Product + protocol" },
      { label: "Chain", value: "Concordium" },
      { label: "Surface", value: "Fan clubs + tickets" },
    ],
    likes: 312,
    accent: "#e0b52a",
    href: "https://encore-frontend.vic-ezealor.workers.dev",
  },
  {
    slug: "strike-terminal",
    title: "Strike terminal",
    word: "Strike",
    year: "2025",
    category: "Product",
    description:
      "A keyboard-first trading terminal built for speed: dense market data, fast order entry, and a layout that stays out of the way.",
    longDescription:
      "Strike is a trading terminal for people who live on the keyboard. I designed the information hierarchy and built the front end: streaming market data, a command palette, compact order entry, and motion that confirms state without adding noise.",
    tags: ["React", "TypeScript", "WebSockets", "Charts"],
    facts: [
      { label: "Role", value: "Design + build" },
      { label: "Input", value: "Keyboard-first" },
      { label: "Surface", value: "Trading terminal" },
    ],
    likes: 143,
    accent: "#6d4aff",
  },
  {
    slug: "ventures",
    title: "Ventures",
    word: "Ventures",
    year: "2026",
    category: "Open source",
    description:
      "A community-driven funding and governance platform where builders pitch, backers fund milestones, and IdeaDAO votes on what ships next.",
    longDescription:
      "VenturesSea is a funding and governance platform for decentralized application development. Builders apply through a hackathon-style process, backers receive IdeaTokens, and milestones release through transparent on-chain votes. I worked across the product design, Next.js front end, and the Solidity contracts behind the IdeaDAO.",
    tags: ["Next.js", "Solidity", "Supabase", "TypeScript"],
    facts: [
      { label: "Role", value: "Design + front end" },
      { label: "Model", value: "IdeaDAO" },
      { label: "Stack", value: "Next.js + Solidity" },
    ],
    likes: 87,
    accent: "#0d9488",
    href: "https://ventures-sea.vercel.app",
  },
];

export const experience: Role[] = [
  {
    company: "Northstar Labs",
    title: "Principal Design Engineer",
    period: "2022 — Now",
    location: "Remote",
    bullets: [
      "Own the design system and the front-end platform for three product lines.",
      "Cut median interaction latency by 41% by rebuilding the data grid around virtualization.",
      "Mentor four engineers on accessibility, motion, and interface architecture.",
    ],
  },
  {
    company: "Fieldwork",
    title: "Senior Product Engineer",
    period: "2019 — 2022",
    location: "Berlin",
    bullets: [
      "Shipped the first version of a collaborative research tool used by 30k researchers.",
      "Built the component library and the visual regression pipeline from scratch.",
      "Partnered with design to define the motion language for the product.",
    ],
  },
  {
    company: "Studio Mono",
    title: "Front-end Developer",
    period: "2017 — 2019",
    location: "Lisbon",
    bullets: [
      "Built editorial sites for cultural institutions and independent publishers.",
      "Introduced performance budgets and reduced average page weight by 62%.",
    ],
  },
];

export const education: Education[] = [
  {
    school: "University of Porto",
    degree: "BSc, Computer Science",
    period: "2013 — 2017",
    note: "Human–computer interaction, typography, and distributed systems.",
  },
  {
    school: "School of Motion",
    degree: "Interface Animation",
    period: "2020",
    note: "A year-long study of timing, easing, and perceived performance.",
  },
];

export const awards = [
  { name: "Awwwards Honorable Mention", year: "2024", project: "Quo" },
  { name: "CSS Design Awards — UI", year: "2025", project: "Aevum Pay" },
  { name: "Indie Pick of the Year", year: "2026", project: "Encore" },
];

export const testimonials = [
  {
    quote:
      "Alex makes the complicated feel obvious. The interface disappeared and the work got faster.",
    name: "Maya Chen",
    role: "VP Product, Aevum Pay",
    initials: "MC",
    color: "#ff5c35",
  },
  {
    quote:
      "The rare engineer who can hold the system in their head and still sweat the last four pixels.",
    name: "Jonas Weber",
    role: "Design Director, Ventures",
    initials: "JW",
    color: "#1d3bff",
  },
  {
    quote:
      "We shipped in half the time we planned. The motion work alone changed how the product felt.",
    name: "Priya Nair",
    role: "Founder, Somela",
    initials: "PN",
    color: "#0f8a4b",
  },
];

export const collaborators = [
  { initials: "MC", color: "#ff5c35" },
  { initials: "JW", color: "#1d3bff" },
  { initials: "PN", color: "#0f8a4b" },
  { initials: "LS", color: "#e0b52a" },
  { initials: "AK", color: "#6d4aff" },
];

export const skills = [
  { label: "Product engineering", value: 38, color: "#ff5c35" },
  { label: "Design systems", value: 24, color: "#1d3bff" },
  { label: "AI & data", value: 22, color: "#0f8a4b" },
  { label: "Craft & writing", value: 16, color: "#e0b52a" },
];

export const nowItems = [
  { id: "n1", text: "Finish the Encore motion spec", meta: "This week", color: "#ff5c35" },
  { id: "n2", text: "Write the Aevum Pay case study", meta: "Next", color: "#1d3bff" },
  { id: "n3", text: "Rebuild the portfolio engine", meta: "Ongoing", color: "#0f8a4b" },
  { id: "n4", text: "Read the View Transitions spec", meta: "Someday", color: "#e0b52a" },
];

export const updates = [
  { id: "u1", title: "Encore fan clubs are live", meta: "2 days ago" },
  { id: "u2", title: "Aevum Pay v2 published", meta: "1 week ago" },
  { id: "u3", title: "Speaking at Interface Craft", meta: "3 weeks ago" },
];

export const reasons = [
  { key: "read", text: "Open the brief. Notice it is mostly constraints, not screens." },
  { key: "think", text: "Map the system before touching the pixels. Find the one interaction that matters." },
  { key: "build", text: "Prototype in the browser. Motion, type, and edge cases at the same time." },
  { key: "ship", text: "Cut scope until it is honest. Then polish the parts people touch every day." },
  { key: "listen", text: "Watch three people use it. Delete the step everyone hesitates on." },
  { key: "write", text: "Document the decision, not the implementation. Future-you is a user too." },
];

export const budgetStops = [
  { label: "Advice", value: "< $5k" },
  { label: "Sprint", value: "$5–15k" },
  { label: "Build", value: "$15–35k" },
  { label: "Partner", value: "$35–75k" },
  { label: "Embedded", value: "$75k+" },
];

export const categories = ["All", "Product", "Open source", "Experiment"] as const;
