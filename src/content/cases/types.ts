export type CaseStatus = "concept" | "client";

export type CaseImage = {
  src: string;
  alt: string;
  caption?: string;
};

export type CaseFrontmatter = {
  title: string;
  slug: string;
  locale: string;
  excerpt: string;
  status: CaseStatus;
  category: string;
  industry: string;
  year: number;
  cover: CaseImage;
  hero?: CaseImage;
  demoUrl?: string;
  video?: { src: string; poster: string; duration?: string };
  gallery: CaseImage[];
  architecture?: CaseImage;
  metrics: { value: string; label: string }[];
  metricsNote?: string;
  services: string[];
  technologies: string[];
  tags: string[];
  featured: boolean;
  order: number;
  seo: { title: string; description: string; ogImage: string };
};
